import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import { sendOpsEventEmail, sendReportReminderAttorneyEmail } from "@/lib/email";
import {
  overdueReportActions,
  REPORT_REMINDER_FIRST_HOURS,
  toMillis,
  type OverdueReportActions,
} from "@/lib/payout-gating";
import { releaseAttorneyPayout } from "@/lib/stripe/release-attorney-payout";
import { formatCurrency, formatDate } from "@/lib/utils";

const HOUR_MS = 60 * 60 * 1000;

export type OverdueReportResult = {
  id: string;
  firstReminder?: "sent" | "skipped" | "failed";
  finalReminder?: "sent" | "failed";
  escalated?: boolean;
};

/**
 * Report reminders (24h, 72h after the hearing) and the 72h escalation to
 * admin review. Each step is claimed in a transaction before any email goes
 * out, so overlapping cron runs never send the same reminder twice.
 */
export async function processOverdueReport(
  db: Firestore,
  requestId: string,
  now: number
): Promise<OverdueReportResult | null> {
  const requestRef = db.collection("appearance_requests").doc(requestId);
  const earningRef = db.collection("earnings").doc(requestId);

  const claimed = await db.runTransaction(async (tx) => {
    const [snap, earningSnap] = await Promise.all([tx.get(requestRef), tx.get(earningRef)]);
    if (!snap.exists) return null;
    const appearance = snap.data()!;
    const actions = overdueReportActions({ appearance, now });
    if (!actions) return null;

    const update: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
    if (actions.sendFirstReminder) update.reportReminder24hSentAt = Timestamp.fromMillis(now);
    if (actions.skipFirstReminder) update.reportReminder24hSkippedAt = Timestamp.fromMillis(now);
    if (actions.sendFinalReminder) update.reportReminder72hSentAt = Timestamp.fromMillis(now);
    if (actions.escalate) {
      update.reportOverdueEscalatedAt = Timestamp.fromMillis(now);
      update.payoutStatus = "admin_review";
      update.adminReview = {
        reason: "missing_report",
        escalatedAt: Timestamp.fromMillis(now),
      };
      if (earningSnap.exists && earningSnap.data()?.status === "held") {
        tx.update(earningRef, {
          status: "admin_review",
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    }
    tx.update(requestRef, update);
    return { appearance, actions };
  });

  if (!claimed) return null;
  const { appearance, actions } = claimed as {
    appearance: Record<string, unknown>;
    actions: OverdueReportActions;
  };
  const result: OverdueReportResult = { id: requestId };
  if (actions.skipFirstReminder) result.firstReminder = "skipped";

  const attorneySnap =
    typeof appearance.attorneyId === "string"
      ? await db.collection("users").doc(appearance.attorneyId).get()
      : null;
  const attorneyEmail = attorneySnap?.data()?.email;
  const hearingMs = toMillis(appearance.hearingDate);

  const remind = async (final: boolean) => {
    if (typeof attorneyEmail !== "string" || !attorneyEmail.includes("@")) return "failed" as const;
    const sent = await sendReportReminderAttorneyEmail({
      to: attorneyEmail,
      attorneyName: String(appearance.attorneyName || "counsel"),
      requestId,
      caseNumber: appearance.caseNumber as string | undefined,
      caseName: appearance.caseName as string | undefined,
      hearingWhen: hearingMs != null ? formatDate(new Date(hearingMs)) : "your appearance",
      payoutLabel: formatCurrency(Number(appearance.budgetCents ?? 0)),
      final,
    });
    if (!sent.sent) {
      await requestRef.update({
        [final ? "reportReminder72hError" : "reportReminder24hError"]:
          sent.error ?? sent.skipped ?? "not sent",
      });
      return "failed" as const;
    }
    return "sent" as const;
  };

  if (actions.sendFirstReminder) result.firstReminder = await remind(false);
  if (actions.sendFinalReminder) result.finalReminder = await remind(true);

  if (actions.escalate) {
    result.escalated = true;
    await sendOpsEventEmail({
      type: "payout_admin_review",
      subject: `Appearance report overdue — moved to admin review — ${requestId}`,
      lines: [
        ["requestId", requestId],
        ["attorneyId", appearance.attorneyId as string | undefined],
        ["attorneyName", appearance.attorneyName as string | undefined],
        ["firmId", appearance.firmId as string | undefined],
        ["case", [appearance.caseNumber, appearance.caseName].filter(Boolean).join(" — ")],
        ["hearing", hearingMs != null ? formatDate(new Date(hearingMs)) : null],
        ["fee", formatCurrency(Number(appearance.budgetCents ?? 0))],
        ["action", "Review in /admin → Appearance reports & payouts"],
      ],
    });
  }

  return result;
}

export type PayoutCronSummary = {
  released: Array<{ id: string; status: string }>;
  retried: Array<{ id: string; status: string }>;
  overdue: OverdueReportResult[];
};

/**
 * Hourly payout job (POST /api/cron/release-payouts):
 * 1. Auto-release reports whose 48h firm review window ended unflagged.
 * 2. Retry approved payouts waiting on Connect / a failed transfer.
 * 3. Report reminders + overdue escalation.
 *
 * It never refunds anything, and never touches `disputed` / `admin_review`
 * bookings beyond what the release gate allows (admin only).
 */
export async function runPayoutCron(db: Firestore, now: number = Date.now()): Promise<PayoutCronSummary> {
  const requests = db.collection("appearance_requests");
  const [dueSnap, approvedSnap, heldSnap] = await Promise.all([
    requests
      .where("payoutStatus", "==", "report_submitted")
      .where("payoutEligibleAt", "<=", Timestamp.fromMillis(now))
      .limit(100)
      .get(),
    requests.where("payoutStatus", "==", "approved").limit(100).get(),
    requests
      .where("payoutStatus", "==", "held")
      .where("hearingDate", "<=", Timestamp.fromMillis(now - REPORT_REMINDER_FIRST_HOURS * HOUR_MS))
      .limit(200)
      .get(),
  ]);

  const summary: PayoutCronSummary = { released: [], retried: [], overdue: [] };

  for (const doc of dueSnap.docs) {
    const r = await releaseAttorneyPayout(db, doc.id, { trigger: "review_window", now });
    summary.released.push({ id: doc.id, status: r.ok ? r.status : `error:${r.code ?? r.error}` });
  }
  for (const doc of approvedSnap.docs) {
    const r = await releaseAttorneyPayout(db, doc.id, { trigger: "connect_ready", now });
    summary.retried.push({ id: doc.id, status: r.ok ? r.status : `error:${r.code ?? r.error}` });
  }
  for (const doc of heldSnap.docs) {
    try {
      const r = await processOverdueReport(db, doc.id, now);
      if (r) summary.overdue.push(r);
    } catch (error) {
      console.error("processOverdueReport failed:", doc.id, error);
    }
  }

  return summary;
}
