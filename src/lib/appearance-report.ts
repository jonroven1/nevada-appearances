import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type Firestore,
} from "firebase-admin/firestore";
import {
  sendAppearanceReportSubmittedFirmEmail,
  sendMatchedCancelFirmEmail,
  sendOpsEventEmail,
  sendPayoutDisputedAttorneyEmail,
  sendPayoutRefundedAttorneyEmail,
} from "@/lib/email";
import { notifyMatchedCancel } from "@/lib/cancel-notices";
import {
  DISPUTE_TYPE_LABELS,
  DISPUTE_TYPES,
  disputeFlagError,
  hasCompleteReport,
  reportSubmissionError,
  reviewWindowEndsAt,
  toMillis,
  validateAppearanceReport,
  type DisputeType,
} from "@/lib/payout-gating";
import {
  releaseAttorneyPayout,
} from "@/lib/stripe/release-attorney-payout";
import { adminResolutionFields } from "@/lib/payout-resolution";
import { getStripe } from "@/lib/stripe/server";
import { formatCurrency, formatDate } from "@/lib/utils";

export class AppearanceActionError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message);
  }
}

function requestRefs(db: Firestore, requestId: string) {
  return {
    requestRef: db.collection("appearance_requests").doc(requestId),
    earningRef: db.collection("earnings").doc(requestId),
  };
}

async function userEmail(db: Firestore, uid: unknown): Promise<string | null> {
  if (typeof uid !== "string" || !uid) return null;
  const snap = await db.collection("users").doc(uid).get();
  const email = snap.data()?.email;
  return typeof email === "string" && email.includes("@") ? email : null;
}

export type SubmitReportResult = {
  payoutStatus: "report_submitted" | "disputed" | "admin_review";
  payoutEligibleAt: string;
};

/** Attorney submits the post-appearance report (marks the request completed). */
export async function submitAppearanceReport(
  db: Firestore,
  requestId: string,
  attorneyUid: string,
  body: unknown,
  now: number = Date.now()
): Promise<SubmitReportResult> {
  const { requestRef, earningRef } = requestRefs(db, requestId);

  const { appearance, payoutStatus, report, eligibleAtMs } = await db.runTransaction(async (tx) => {
    const [snap, earningSnap] = await Promise.all([tx.get(requestRef), tx.get(earningRef)]);
    if (!snap.exists) throw new AppearanceActionError("Request not found.", 404);
    const appearance = snap.data()!;

    const blocked = reportSubmissionError({ appearance, uid: attorneyUid, now });
    if (blocked) throw new AppearanceActionError(blocked, 403);

    const parsed = validateAppearanceReport(body, {
      requestId,
      attorneyId: attorneyUid,
    });
    if (!parsed.ok) throw new AppearanceActionError(parsed.error);

    const attorneyPublicRef = db.collection("attorneys_public").doc(attorneyUid);
    const firmPublicRef = db.collection("firms_public").doc(String(appearance.firmId));
    const [attorneyPublicSnap, firmPublicSnap] = await Promise.all([
      tx.get(attorneyPublicRef),
      tx.get(firmPublicRef),
    ]);

    // A flag (or overdue escalation) before the report keeps the payout frozen
    // for admin review; a late report never restarts automatic release.
    const payoutStatus: SubmitReportResult["payoutStatus"] =
      appearance.payoutStatus === "disputed" || appearance.payoutStatus === "admin_review"
        ? appearance.payoutStatus
        : "report_submitted";
    const eligibleAtMs = reviewWindowEndsAt(toMillis(appearance.hearingDate) ?? now, now);

    tx.update(requestRef, {
      status: "completed",
      appearanceReport: {
        ...parsed.value,
        submittedAt: FieldValue.serverTimestamp(),
        submittedBy: attorneyUid,
      },
      payoutStatus,
      payoutEligibleAt: Timestamp.fromMillis(eligibleAtMs),
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (earningSnap.exists && earningSnap.data()?.status === "held") {
      tx.update(earningRef, {
        status: "report_submitted",
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    for (const publicSnap of [attorneyPublicSnap, firmPublicSnap]) {
      if (publicSnap.exists && appearance.status === "matched") {
        tx.update(publicSnap.ref, {
          completedAppearances: FieldValue.increment(1),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    }

    return { appearance, payoutStatus, report: parsed.value, eligibleAtMs };
  });

  const releaseAtLabel = formatDate(new Date(eligibleAtMs));
  const firmEmail = await userEmail(db, appearance.firmId);
  if (firmEmail) {
    const result = await sendAppearanceReportSubmittedFirmEmail({
      to: firmEmail,
      firmName: String(appearance.firmName || "there"),
      attorneyName: String(appearance.attorneyName || "Your appearance attorney"),
      requestId,
      caseNumber: appearance.caseNumber,
      caseName: appearance.caseName,
      outcome: report.outcome,
      nextHearingDate: report.nextHearingDate,
      notes: report.notes,
      attachmentCount: report.attachments.length,
      releaseAtLabel,
    });
    if (!result.sent) {
      console.warn("Report email to firm not sent:", requestId, result.error ?? result.skipped);
    }
  }

  void sendOpsEventEmail({
    type: "appearance_report",
    subject: `Appearance report submitted — ${requestId}`,
    lines: [
      ["requestId", requestId],
      ["attorneyId", attorneyUid],
      ["firmId", appearance.firmId],
      ["payoutStatus", payoutStatus],
      ["autoReleaseAt", releaseAtLabel],
    ],
  });

  return {
    payoutStatus,
    payoutEligibleAt: new Date(eligibleAtMs).toISOString(),
  };
}

/** Firm or admin flags a no-show / dispute; blocks release until admin review. */
export async function flagPayoutDispute(
  db: Firestore,
  requestId: string,
  input: {
    actor: "firm" | "admin";
    uid: string;
    type: unknown;
    reason: unknown;
  },
  now: number = Date.now()
): Promise<{ payoutStatus: "disputed" }> {
  const type = input.type as DisputeType;
  if (!(DISPUTE_TYPES as readonly string[]).includes(type)) {
    throw new AppearanceActionError("Choose no-show or dispute.");
  }
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  if (reason.length < 5) {
    throw new AppearanceActionError("Briefly describe what happened.");
  }
  if (reason.length > 2000) {
    throw new AppearanceActionError("Description is too long.");
  }

  const { requestRef, earningRef } = requestRefs(db, requestId);
  const appearance = await db.runTransaction(async (tx) => {
    const [snap, earningSnap] = await Promise.all([tx.get(requestRef), tx.get(earningRef)]);
    if (!snap.exists) throw new AppearanceActionError("Request not found.", 404);
    const appearance = snap.data()!;
    const earning = earningSnap.data();

    const blocked = disputeFlagError({
      appearance,
      actor: input.actor,
      uid: input.uid,
      now,
    });
    if (blocked) throw new AppearanceActionError(blocked, 403);
    if (earning?.status === "releasing" || earning?.status === "paid") {
      throw new AppearanceActionError(
        "The attorney payout is already being released. Email info@nevadaappearances.com for help.",
        409
      );
    }

    tx.update(requestRef, {
      payoutStatus: "disputed",
      dispute: {
        type,
        reason,
        flaggedBy: input.uid,
        flaggedByRole: input.actor,
        flaggedAt: FieldValue.serverTimestamp(),
      },
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (earningSnap.exists) {
      tx.update(earningRef, {
        status: "disputed",
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    return appearance;
  });

  void sendOpsEventEmail({
    type: "payout_dispute",
    subject: `${DISPUTE_TYPE_LABELS[type]} flagged — ${requestId}`,
    lines: [
      ["requestId", requestId],
      ["type", type],
      ["flaggedBy", `${input.actor}:${input.uid}`],
      ["reason", reason],
      ["attorneyId", appearance.attorneyId],
      ["firmId", appearance.firmId],
      ["reportSubmitted", hasCompleteReport(appearance.appearanceReport)],
    ],
  });

  const attorneyEmail = await userEmail(db, appearance.attorneyId);
  if (attorneyEmail) {
    void sendPayoutDisputedAttorneyEmail({
      to: attorneyEmail,
      attorneyName: String(appearance.attorneyName || "counsel"),
      requestId,
      caseNumber: appearance.caseNumber,
      caseName: appearance.caseName,
      disputeLabel: DISPUTE_TYPE_LABELS[type],
    });
  }

  return { payoutStatus: "disputed" };
}

export type AdminPayoutAction = "release" | "refund" | "dismiss";

/** Admin resolution of a held / disputed payout. */
export async function resolvePayoutAsAdmin(
  db: Firestore,
  requestId: string,
  input: { action: unknown; adminUid: string; note?: unknown; now?: number }
): Promise<Record<string, unknown>> {
  const action = input.action as AdminPayoutAction;
  const note = typeof input.note === "string" ? input.note.trim().slice(0, 2000) : "";
  const { requestRef, earningRef } = requestRefs(db, requestId);

  if (action === "release") {
    const result = await releaseAttorneyPayout(db, requestId, {
      trigger: "admin",
      actorUid: input.adminUid,
    });
    if (!result.ok) throw new AppearanceActionError(result.error);
    if (note) {
      await requestRef.update({ adminResolutionNote: note });
    }
    void sendOpsEventEmail({
      type: "payout_released",
      subject: `Admin released payout — ${requestId}`,
      lines: [
        ["requestId", requestId],
        ["adminUid", input.adminUid],
        ["result", result.status],
        ["note", note],
      ],
    });
    return { result };
  }

  if (action === "dismiss") {
    const payoutStatus = await db.runTransaction(async (tx) => {
      const [snap, earningSnap] = await Promise.all([tx.get(requestRef), tx.get(earningRef)]);
      if (!snap.exists) throw new AppearanceActionError("Request not found.", 404);
      const appearance = snap.data()!;
      if (appearance.payoutStatus !== "disputed" && appearance.payoutStatus !== "admin_review") {
        throw new AppearanceActionError("Only payouts under admin review can be dismissed.");
      }
      const next = hasCompleteReport(appearance.appearanceReport)
        ? "report_submitted"
        : "held";
      tx.update(requestRef, {
        payoutStatus: next,
        ...adminResolutionFields(appearance, "dismissed", input.adminUid, note),
        updatedAt: FieldValue.serverTimestamp(),
      });
      if (earningSnap.exists) {
        tx.update(earningRef, {
          status: next,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      return next;
    });
    return { payoutStatus };
  }

  if (action === "refund") {
    return refundHeldAppearance(db, requestId, input.adminUid, note, input.now ?? Date.now());
  }

  throw new AppearanceActionError("Unknown action.");
}

/** Full refund to the firm of a payout that was never transferred. */
async function refundHeldAppearance(
  db: Firestore,
  requestId: string,
  adminUid: string,
  note: string,
  now: number
) {
  const { requestRef, earningRef } = requestRefs(db, requestId);

  const appearance: DocumentData = await db.runTransaction(async (tx) => {
    const [snap, earningSnap] = await Promise.all([tx.get(requestRef), tx.get(earningRef)]);
    if (!snap.exists) throw new AppearanceActionError("Request not found.", 404);
    const appearance = snap.data()!;
    const earningStatus = earningSnap.data()?.status;
    if (earningStatus === "paid" || earningStatus === "releasing") {
      throw new AppearanceActionError(
        "Payout already transferred — reverse it in Stripe before refunding."
      );
    }
    if (appearance.payoutStatus === "refunded" || appearance.status === "cancelled") {
      throw new AppearanceActionError("Already refunded.");
    }
    if (appearance.status !== "matched" && appearance.status !== "completed") {
      throw new AppearanceActionError("Only matched or reported appearances can be refunded here.");
    }
    if (earningSnap.exists) {
      tx.update(earningRef, { status: "refunding", updatedAt: FieldValue.serverTimestamp() });
    }
    return appearance;
  });

  let refundId: string | undefined;
  let refundAmountCents: number | undefined;
  const paymentIntentId = appearance.stripePaymentIntentId;
  try {
    if (typeof paymentIntentId === "string" && paymentIntentId) {
      const refund = await getStripe().refunds.create(
        {
          payment_intent: paymentIntentId,
          reason: "requested_by_customer",
          metadata: {
            requestId,
            reason: `admin_${appearance.dispute?.type ?? "refund"}`,
          },
        },
        { idempotencyKey: `payout-dispute-refund-${requestId}` }
      );
      refundId = refund.id;
      refundAmountCents = refund.amount;
    }
  } catch (error) {
    await earningRef.update({ status: "disputed", updatedAt: FieldValue.serverTimestamp() });
    throw new AppearanceActionError(
      error instanceof Error ? `Refund failed: ${error.message}` : "Refund failed."
    );
  }

  const wasCompleted = appearance.status === "completed";
  await requestRef.update({
    status: "cancelled",
    cancelledAt: FieldValue.serverTimestamp(),
    cancelReason: `admin_${appearance.dispute?.type ?? "refund"}`,
    payoutStatus: "refunded",
    payoutTransferPending: false,
    ...adminResolutionFields(appearance, "refunded", adminUid, note),
    ...(refundId ? { stripeRefundId: refundId } : {}),
    updatedAt: FieldValue.serverTimestamp(),
  });
  await earningRef.set(
    {
      status: "refunded",
      refundedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      ...(refundId ? { stripeRefundId: refundId } : {}),
    },
    { merge: true }
  );

  if (wasCompleted) {
    for (const ref of [
      db.collection("attorneys_public").doc(String(appearance.attorneyId)),
      db.collection("firms_public").doc(String(appearance.firmId)),
    ]) {
      const snap = await ref.get();
      if (snap.exists && Number(snap.data()?.completedAppearances ?? 0) > 0) {
        await ref.update({ completedAppearances: FieldValue.increment(-1) });
      }
    }
  }

  void sendOpsEventEmail({
    type: "payout_dispute",
    subject: `Admin issued full refund — ${requestId}`,
    lines: [
      ["requestId", requestId],
      ["adminUid", adminUid],
      ["refundId", refundId],
      ["refundAmountCents", refundAmountCents],
      ["note", note],
    ],
  });

  const hearingMs = toMillis(appearance.hearingDate);
  if (appearance.status === "matched" && hearingMs != null && hearingMs > now) {
    // Booked attorney is still expected in court: send the full do-not-appear notices.
    await notifyMatchedCancel(db, {
      requestId,
      cancelledBy: "admin",
      refunded: Boolean(refundId),
      refundAmountCents,
      now,
    });
    return { payoutStatus: "refunded", refundId, refundAmountCents };
  }

  const caseLabel =
    [appearance.caseNumber, appearance.caseName].filter(Boolean).join(" — ") || "appearance";
  const [firmEmail, attorneyEmail] = await Promise.all([
    userEmail(db, appearance.firmId),
    userEmail(db, appearance.attorneyId),
  ]);
  if (firmEmail) {
    void sendMatchedCancelFirmEmail({
      to: firmEmail,
      firmName: String(appearance.firmName || "there"),
      caseLabel,
      hearingSummary: [
        appearance.hearingType,
        hearingMs != null ? formatDate(new Date(hearingMs)) : null,
        appearance.county,
        appearance.court,
      ]
        .filter(Boolean)
        .join(", "),
      refundAmountLabel: formatCurrency(refundAmountCents ?? Number(appearance.totalCents ?? 0)),
      refunded: Boolean(refundId),
    });
  }
  if (attorneyEmail) {
    void sendPayoutRefundedAttorneyEmail({
      to: attorneyEmail,
      attorneyName: String(appearance.attorneyName || "counsel"),
      requestId,
      caseNumber: appearance.caseNumber,
      caseName: appearance.caseName,
    });
  }

  return { payoutStatus: "refunded", refundId, refundAmountCents };
}
