import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type Firestore,
} from "firebase-admin/firestore";
import type Stripe from "stripe";
import {
  CANCELLATION_TIER_LABELS,
  computeCancellationQuote,
  type CancellationQuote,
  type CancellationQuoteResult,
  type CancellationTier,
  type MatchedCancellationRecord,
} from "@/lib/cancellation-policy";
import { notifyMatchedCancel, type CancelActor } from "@/lib/cancel-notices";
import { toMillis } from "@/lib/payout-gating";
import { captureServerAnalyticsEvent } from "@/lib/posthog-server";
import { releaseAttorneyPayout } from "@/lib/stripe/release-attorney-payout";
import { getStripe } from "@/lib/stripe/server";

/** Matched cancels allowed until the hearing / deposition start time. */
export function canCancelMatchedAppearance(
  hearingDate: unknown,
  now: Date = new Date()
): boolean {
  const hearingMs = toMillis(hearingDate);
  if (hearingMs == null) return false;
  return hearingMs > now.getTime();
}

export type { MatchedCancellationRecord };

export type MatchedCancelResult = {
  status: "cancelled";
  refunded: boolean;
  refundId?: string;
  refundAmountCents?: number;
  tier: CancellationTier;
  attorneyShareCents: number;
  attorneyPayoutStatus: NonNullable<MatchedCancellationRecord["attorneyPayoutStatus"]>;
  cancellation: MatchedCancellationRecord;
  emails: { firm?: string; attorney?: string };
};

export class CancellationTierChangedError extends Error {
  constructor(readonly quote: CancellationQuote) {
    super(
      `The cancellation terms changed while you were deciding (now: ${CANCELLATION_TIER_LABELS[quote.tier]}). Review the updated amounts and confirm again.`
    );
  }
}

export class MatchedCancelError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message);
  }
}

/** Server-side quote for a matched booking at `now` (no side effects). */
export function quoteMatchedCancellation(
  appearance: DocumentData,
  options: { now?: number; adminFullRefund?: boolean } = {}
): CancellationQuoteResult {
  const hearingMs = toMillis(appearance.hearingDate);
  if (hearingMs == null) {
    return { ok: false, code: "invalid_amounts", reason: "This appearance has no start time." };
  }
  const appearanceFeeCents = Number(appearance.budgetCents);
  const platformFeeCents = Number(appearance.platformFeeCents ?? 0);
  return computeCancellationQuote({
    now: options.now ?? Date.now(),
    hearingMs,
    acceptedAtMs: toMillis(appearance.acceptedAt),
    appearanceFeeCents,
    platformFeeCents,
    cardProcessingFeeCents:
      typeof appearance.cardProcessingFeeCents === "number"
        ? appearance.cardProcessingFeeCents
        : null,
    totalCents: Number(appearance.totalCents ?? appearanceFeeCents + platformFeeCents),
    adminFullRefund: options.adminFullRefund,
  });
}

function fullRefundOf(quote: CancellationQuote): CancellationQuote {
  return {
    ...quote,
    attorneySharePercent: 0,
    attorneyShareCents: 0,
    firmRefundCents: quote.totalChargedCents,
    retainedPlatformFeeCents: 0,
    retainedCardProcessingCents: 0,
  };
}

async function findCancellationRefund(
  stripe: Stripe,
  paymentIntentId: string,
  requestId: string
): Promise<Stripe.Refund | null> {
  const list = await stripe.refunds.list({ payment_intent: paymentIntentId, limit: 20 });
  return (
    list.data.find(
      (r) =>
        r.metadata?.requestId === requestId &&
        r.metadata?.reason === "firm_cancelled_matched_appearance" &&
        r.status !== "failed" &&
        r.status !== "canceled"
    ) ?? null
  );
}

/**
 * Cancel a matched booking under the tiered policy (Terms Section 4.3):
 * partial (or full) Stripe refund to the firm, the attorney's late-cancel
 * share released through the normal payout transfer (or held until their
 * Stripe Connect payouts are ready), then notices.
 *
 * Idempotent: the first call records the quote; retries reuse it, find the
 * existing refund / transfer instead of creating new ones, and never resend
 * notices. Caller verifies the actor may cancel this request.
 */
export async function cancelMatchedAppearanceRequest(
  db: Firestore,
  requestId: string,
  options: {
    actor: CancelActor;
    actorUid: string;
    adminFullRefund?: boolean;
    /** Tier the user confirmed; a different server-side tier aborts with 409. */
    expectedTier?: CancellationTier;
    now?: number;
  }
): Promise<MatchedCancelResult> {
  const now = options.now ?? Date.now();
  const requestRef = db.collection("appearance_requests").doc(requestId);
  const earningRef = db.collection("earnings").doc(requestId);

  const claimed = await db.runTransaction(async (tx) => {
    const snap = await tx.get(requestRef);
    if (!snap.exists) throw new MatchedCancelError("Request not found.", 404);
    const appearance = snap.data()!;
    const existing = appearance.cancellation as MatchedCancellationRecord | undefined;

    if (appearance.status === "cancelled" && existing?.state === "completed") {
      return { kind: "done" as const, appearance, record: existing };
    }
    if (appearance.status !== "matched") {
      throw new MatchedCancelError("Only matched requests can be refund-cancelled this way.");
    }
    if (existing?.state === "pending") {
      return { kind: "resume" as const, appearance, record: existing };
    }

    const result = quoteMatchedCancellation(appearance, {
      now,
      adminFullRefund: options.actor === "admin" && options.adminFullRefund === true,
    });
    if (!result.ok) throw new MatchedCancelError(result.reason);
    if (options.expectedTier && options.expectedTier !== result.quote.tier) {
      throw new CancellationTierChangedError(result.quote);
    }

    const record: MatchedCancellationRecord = {
      ...result.quote,
      state: "pending",
      actor: options.actor,
      actorUid: options.actorUid,
      adminOverride: result.quote.tier === "admin_full",
    };
    tx.update(requestRef, {
      cancellation: { ...record, requestedAt: Timestamp.fromMillis(now) },
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { kind: "claimed" as const, appearance, record };
  });

  if (claimed.kind === "done") {
    return resultFrom(claimed.record, {});
  }

  const { appearance } = claimed;
  let record: MatchedCancellationRecord = { ...claimed.record };
  let quote: CancellationQuote = record;

  const paymentIntentId =
    typeof appearance.stripePaymentIntentId === "string"
      ? appearance.stripePaymentIntentId
      : null;

  let refundId: string | null = null;
  let refundedCents = 0;
  let charged = false;

  if (paymentIntentId) {
    const stripe = getStripe();
    const pi = await stripe.paymentIntents.retrieve(paymentIntentId);
    const chargeId =
      typeof pi.latest_charge === "string" ? pi.latest_charge : pi.latest_charge?.id;
    charged = pi.status === "succeeded" && Boolean(chargeId);

    if (charged && chargeId) {
      const charge = await stripe.charges.retrieve(chargeId);
      const earningSnap = await earningRef.get();
      const hasTransfer =
        Boolean(charge.transfer) || typeof earningSnap.data()?.stripeTransferId === "string";

      // Legacy destination charges already moved the fee to the attorney; a
      // partial reversal there is not supported, so they keep the old rule.
      if (hasTransfer && quote.attorneyShareCents > 0) {
        quote = fullRefundOf(quote);
        record = { ...record, ...quote, adjustment: "legacy_destination_charge" };
      }

      const existingRefund = await findCancellationRefund(stripe, paymentIntentId, requestId);
      if (existingRefund) {
        refundId = existingRefund.id;
        refundedCents = existingRefund.amount;
      } else if (charge.refunded) {
        refundedCents = charge.amount_refunded;
      } else if (quote.firmRefundCents > 0) {
        const refund = await stripe.refunds.create(
          {
            payment_intent: paymentIntentId,
            amount: Math.min(quote.firmRefundCents, charge.amount - charge.amount_refunded),
            reverse_transfer: hasTransfer,
            refund_application_fee: hasTransfer,
            reason: "requested_by_customer",
            metadata: {
              requestId,
              reason: "firm_cancelled_matched_appearance",
              tier: quote.tier,
              attorneyShare: String(quote.attorneyShareCents),
              attorneySharePercent: String(quote.attorneySharePercent),
              retainedPlatformFee: String(quote.retainedPlatformFeeCents),
              retainedCardProcessing: String(quote.retainedCardProcessingCents),
              actor: options.actor,
              caseNumber:
                typeof appearance.caseNumber === "string" ? appearance.caseNumber : "",
            },
          },
          { idempotencyKey: `matched-cancel-refund-${requestId}` }
        );
        refundId = refund.id;
        refundedCents = refund.amount;
      }
    }
  }

  if (!charged) {
    quote = fullRefundOf(quote);
    record = { ...record, ...quote, firmRefundCents: 0, adjustment: "no_charge" };
  }

  const shareCents = quote.attorneyShareCents;
  record = {
    ...record,
    charged,
    refundId,
    firmRefundCents: charged ? refundedCents || quote.firmRefundCents : 0,
    attorneyPayoutStatus: shareCents > 0 ? "pending_payout" : "none",
  };

  // Finalize once: only the call that flips pending → completed sends notices.
  const finalized = await db.runTransaction(async (tx) => {
    const [snap, earningSnap] = await Promise.all([tx.get(requestRef), tx.get(earningRef)]);
    const current = snap.data();
    if (current?.status === "cancelled" && current.cancellation?.state === "completed") {
      return false;
    }
    tx.update(requestRef, {
      status: "cancelled",
      cancelledAt: FieldValue.serverTimestamp(),
      cancelReason:
        options.actor === "admin" ? "admin_cancelled_matched" : "firm_cancelled_matched",
      payoutStatus: shareCents > 0 ? "approved" : "refunded",
      payoutTransferPending: shareCents > 0,
      cancellation: {
        ...record,
        state: "completed",
        requestedAt: current?.cancellation?.requestedAt ?? Timestamp.fromMillis(now),
        completedAt: FieldValue.serverTimestamp(),
      },
      updatedAt: FieldValue.serverTimestamp(),
      ...(refundId ? { stripeRefundId: refundId } : {}),
    });
    if (earningSnap.exists) {
      const earning = earningSnap.data()!;
      tx.update(
        earningRef,
        shareCents > 0
          ? {
              lateCancel: true,
              lateCancelTier: quote.tier,
              originalAmountCents:
                typeof earning.originalAmountCents === "number"
                  ? earning.originalAmountCents
                  : earning.amountCents,
              amountCents: shareCents,
              status: earning.status === "paid" ? "paid" : "held",
              updatedAt: FieldValue.serverTimestamp(),
              ...(refundId ? { stripeRefundId: refundId } : {}),
            }
          : {
              status: "refunded",
              refundedAt: FieldValue.serverTimestamp(),
              updatedAt: FieldValue.serverTimestamp(),
              ...(refundId ? { stripeRefundId: refundId } : {}),
            }
      );
    }
    return true;
  });

  if (shareCents > 0) {
    const payout = await releaseAttorneyPayout(db, requestId, {
      trigger: "late_cancel",
      actorUid: options.actorUid,
      now,
    });
    const status: MatchedCancellationRecord["attorneyPayoutStatus"] = !payout.ok
      ? "error"
      : payout.status === "paid" || payout.status === "already_paid"
        ? "paid"
        : "pending_payout";
    const transferId =
      payout.ok && "transferId" in payout ? (payout.transferId ?? null) : null;
    record = { ...record, attorneyPayoutStatus: status, attorneyTransferId: transferId };
    await requestRef.update({
      "cancellation.attorneyPayoutStatus": status,
      "cancellation.attorneyTransferId": transferId,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  const emails: MatchedCancelResult["emails"] = {};
  if (finalized) {
    await captureServerAnalyticsEvent({
      distinctId: String(appearance.firmId ?? options.actorUid),
      event: "matched_request_cancelled",
      insertId: `matched_request_cancelled:${requestId}`,
      properties: {
        request_id: requestId,
        appearance_type: appearance.appearanceType ?? "hearing",
        actor: options.actor,
        tier: record.tier,
        attorney_share_cents: record.attorneyShareCents,
        attorney_share_percent: record.attorneySharePercent,
        firm_refund_cents: record.firmRefundCents,
        total_charged_cents: record.totalChargedCents,
        hours_before_hearing: Math.round(record.hoursBeforeHearing * 10) / 10,
        attorney_payout_status: record.attorneyPayoutStatus,
      },
    });
    // Notices read `cancellation` from the request doc (tier, share, payout state).
    const notices = await notifyMatchedCancel(db, {
      requestId,
      cancelledBy: options.actor,
      refunded: Boolean(record.charged) && record.firmRefundCents > 0,
      refundAmountCents: record.firmRefundCents,
      now,
    }).catch(() => ({ notified: false as const }));
    if (notices.notified) {
      emails.firm = notices.results.firmEmail.status;
      emails.attorney = notices.results.attorneyEmail.status;
    }
  }

  return resultFrom(record, emails);
}

function resultFrom(
  record: MatchedCancellationRecord,
  emails: MatchedCancelResult["emails"]
): MatchedCancelResult {
  return {
    status: "cancelled",
    refunded: Boolean(record.charged) && record.firmRefundCents > 0,
    refundId: record.refundId ?? undefined,
    refundAmountCents: record.firmRefundCents,
    tier: record.tier,
    attorneyShareCents: record.attorneyShareCents,
    attorneyPayoutStatus: record.attorneyPayoutStatus ?? "none",
    cancellation: record,
    emails,
  };
}
