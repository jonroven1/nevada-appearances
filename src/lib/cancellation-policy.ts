import { calculateCardProcessingFeeCents } from "./card-processing";

/**
 * Firm-initiated cancellation of a matched appearance (Terms Section 4.3).
 * Court appearances and depositions use the same tiers: `hearingMs` is the
 * hearing or deposition start, and `appearanceFeeCents` is the fee actually
 * charged (for hourly depositions, expected hours × rate).
 *
 * Hearing dates are stored as absolute instants (entered and shown in
 * America/Los_Angeles), so "hours before the hearing" is a plain millisecond
 * difference between the time the cancellation is received and that instant;
 * DST shifts are already folded into the stored instant.
 */

const HOUR_MS = 60 * 60 * 1000;

/**
 * Bookings accepted before this instant keep the previous rule (full refund
 * any time before the hearing). Midnight Pacific, December 9, 2026 — the
 * effective date printed in the Terms.
 */
export const LATE_CANCEL_POLICY_EFFECTIVE_AT_MS = Date.parse("2026-12-09T08:00:00Z");
export const LATE_CANCEL_POLICY_EFFECTIVE_DATE_LABEL = "December 9, 2026";

/** Free cancellation window after acceptance (only if the hearing is >24h out). */
export const CANCEL_GRACE_WINDOW_HOURS = 2;
export const FULL_REFUND_NOTICE_HOURS = 48;
export const LATE_CANCEL_NOTICE_HOURS = 24;
export const LATE_CANCEL_SHARE_PERCENT = 25;
export const VERY_LATE_CANCEL_SHARE_PERCENT = 50;

export type CancellationTier =
  /** Accepted before the policy took effect: previous full-refund rule. */
  | "grandfathered"
  /** Within 2h of acceptance and the hearing is more than 24h away. */
  | "grace"
  /** More than 48h before the hearing. */
  | "full"
  /** 24–48h before the hearing: attorney receives 25% of the appearance fee. */
  | "late_25"
  /** Under 24h before the hearing: attorney receives 50% of the appearance fee. */
  | "late_50"
  /** Platform admin overrode the tier with a full refund. */
  | "admin_full";

export type CancellationQuote = {
  tier: CancellationTier;
  attorneySharePercent: number;
  /** Paid to the Appearance Attorney out of the held appearance fee. */
  attorneyShareCents: number;
  /** Refunded to the firm's card. */
  firmRefundCents: number;
  /** Matched booking fee kept by the platform (0 on full refunds). */
  retainedPlatformFeeCents: number;
  /** Card processing kept on the non-refunded portion (0 on full refunds). */
  retainedCardProcessingCents: number;
  totalChargedCents: number;
  appearanceFeeCents: number;
  /** Hours from receipt of the cancellation to the hearing start. */
  hoursBeforeHearing: number;
  cancelledAtMs: number;
};

export type CancellationQuoteResult =
  | { ok: true; quote: CancellationQuote }
  | { ok: false; code: "hearing_started" | "invalid_amounts"; reason: string };

export type CancellationQuoteInput = {
  /** When the cancellation was received. */
  now: number;
  hearingMs: number;
  /** Null for legacy bookings without an acceptance time (treated as grandfathered). */
  acceptedAtMs: number | null;
  appearanceFeeCents: number;
  platformFeeCents: number;
  /** Stored card processing; derived from the total when absent (legacy docs). */
  cardProcessingFeeCents?: number | null;
  totalCents: number;
  adminFullRefund?: boolean;
  policyEffectiveAtMs?: number;
};

function isCents(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

export function cancellationTierFor(input: {
  now: number;
  hearingMs: number;
  acceptedAtMs: number | null;
  adminFullRefund?: boolean;
  policyEffectiveAtMs?: number;
}): CancellationTier | null {
  const hoursBefore = (input.hearingMs - input.now) / HOUR_MS;
  if (hoursBefore <= 0) return null;
  if (input.adminFullRefund) return "admin_full";

  const effectiveAt = input.policyEffectiveAtMs ?? LATE_CANCEL_POLICY_EFFECTIVE_AT_MS;
  if (input.acceptedAtMs == null || input.acceptedAtMs < effectiveAt) {
    return "grandfathered";
  }

  const sinceAcceptMs = input.now - input.acceptedAtMs;
  if (
    sinceAcceptMs <= CANCEL_GRACE_WINDOW_HOURS * HOUR_MS &&
    hoursBefore > LATE_CANCEL_NOTICE_HOURS
  ) {
    return "grace";
  }
  if (hoursBefore > FULL_REFUND_NOTICE_HOURS) return "full";
  if (hoursBefore >= LATE_CANCEL_NOTICE_HOURS) return "late_25";
  return "late_50";
}

export function attorneySharePercentFor(tier: CancellationTier): number {
  if (tier === "late_25") return LATE_CANCEL_SHARE_PERCENT;
  if (tier === "late_50") return VERY_LATE_CANCEL_SHARE_PERCENT;
  return 0;
}

/**
 * Tier, attorney share and firm refund (all integer cents).
 *
 * Full-refund tiers return the whole charge. Late tiers keep the matched
 * booking fee, pay the attorney their share of the appearance fee, and keep
 * the card processing attributable to those two retained amounts (same
 * 2.9% + $0.30 formula as the original charge, capped at what was charged);
 * the rest of the card processing is refunded with the remaining fee.
 */
export function computeCancellationQuote(
  input: CancellationQuoteInput
): CancellationQuoteResult {
  const { appearanceFeeCents, platformFeeCents, totalCents } = input;
  if (!isCents(appearanceFeeCents) || !isCents(platformFeeCents) || !isCents(totalCents)) {
    return { ok: false, code: "invalid_amounts", reason: "Booking amounts are missing." };
  }
  const derivedProcessing = totalCents - appearanceFeeCents - platformFeeCents;
  const cardProcessingCents = isCents(input.cardProcessingFeeCents)
    ? input.cardProcessingFeeCents
    : Math.max(0, derivedProcessing);
  if (appearanceFeeCents + platformFeeCents + cardProcessingCents > totalCents) {
    return { ok: false, code: "invalid_amounts", reason: "Booking amounts don't add up." };
  }

  const tier = cancellationTierFor(input);
  if (!tier) {
    return {
      ok: false,
      code: "hearing_started",
      reason:
        "The hearing has started, so the appearance can no longer be cancelled. Email info@nevadaappearances.com for help.",
    };
  }

  const hoursBeforeHearing = (input.hearingMs - input.now) / HOUR_MS;
  const percent = attorneySharePercentFor(tier);
  const base = {
    tier,
    attorneySharePercent: percent,
    totalChargedCents: totalCents,
    appearanceFeeCents,
    hoursBeforeHearing,
    cancelledAtMs: input.now,
  };

  if (percent === 0) {
    return {
      ok: true,
      quote: {
        ...base,
        attorneyShareCents: 0,
        firmRefundCents: totalCents,
        retainedPlatformFeeCents: 0,
        retainedCardProcessingCents: 0,
      },
    };
  }

  const attorneyShareCents = Math.round((appearanceFeeCents * percent) / 100);
  const retainedCardProcessingCents = Math.min(
    cardProcessingCents,
    calculateCardProcessingFeeCents(platformFeeCents + attorneyShareCents)
  );
  const firmRefundCents =
    totalCents - platformFeeCents - attorneyShareCents - retainedCardProcessingCents;

  return {
    ok: true,
    quote: {
      ...base,
      attorneyShareCents,
      firmRefundCents,
      retainedPlatformFeeCents: platformFeeCents,
      retainedCardProcessingCents,
    },
  };
}

/** Instants at which the tier changes, for showing deadlines in Pacific time. */
export function cancellationDeadlines(input: {
  hearingMs: number;
  acceptedAtMs: number | null;
  policyEffectiveAtMs?: number;
}): { graceEndsAtMs: number | null; fullRefundEndsAtMs: number; lateShareStartsAtMs: number; veryLateStartsAtMs: number } {
  const effectiveAt = input.policyEffectiveAtMs ?? LATE_CANCEL_POLICY_EFFECTIVE_AT_MS;
  const fullRefundEndsAtMs = input.hearingMs - FULL_REFUND_NOTICE_HOURS * HOUR_MS;
  const veryLateStartsAtMs = input.hearingMs - LATE_CANCEL_NOTICE_HOURS * HOUR_MS;
  let graceEndsAtMs: number | null = null;
  if (input.acceptedAtMs != null && input.acceptedAtMs >= effectiveAt) {
    // The grace window also ends once the hearing is 24h away.
    const end = Math.min(
      input.acceptedAtMs + CANCEL_GRACE_WINDOW_HOURS * HOUR_MS,
      veryLateStartsAtMs
    );
    if (end > input.acceptedAtMs && end > fullRefundEndsAtMs) graceEndsAtMs = end;
  }
  return {
    graceEndsAtMs,
    fullRefundEndsAtMs,
    lateShareStartsAtMs: fullRefundEndsAtMs,
    veryLateStartsAtMs,
  };
}

export const CANCELLATION_TIER_LABELS: Record<CancellationTier, string> = {
  grandfathered: "Full refund (booked before the late-cancellation policy)",
  grace: "Full refund (within 2 hours of acceptance)",
  full: "Full refund (more than 48 hours before the hearing)",
  late_25: "Late cancellation (24–48 hours before the hearing)",
  late_50: "Late cancellation (less than 24 hours before the hearing)",
  admin_full: "Full refund (administrator override)",
};

/** Tier label naming the event ("deposition" instead of "hearing" when relevant). */
export function cancellationTierLabel(tier: CancellationTier, appearanceType?: unknown): string {
  const label = CANCELLATION_TIER_LABELS[tier] ?? "Cancellation";
  return appearanceType === "deposition" ? label.replace("the hearing", "the deposition") : label;
}

export function isLateCancellationTier(tier: CancellationTier): boolean {
  return attorneySharePercentFor(tier) > 0;
}

/**
 * Stored on `appearance_requests/{id}.cancellation`. Written as `pending`
 * when the cancellation is received (that time fixes the tier), then
 * `completed` once Stripe and Firestore are settled. Notices for the matched
 * attorney (email / SMS / push) should read `tier` and `attorneyShareCents`.
 */
export type MatchedCancellationRecord = CancellationQuote & {
  state: "pending" | "completed";
  actor: "firm" | "admin";
  actorUid: string;
  adminOverride: boolean;
  /** False when no successful charge existed (nothing refunded or paid). */
  charged?: boolean;
  refundId?: string | null;
  /** Late-cancel share transfer: paid, held until Connect is ready, or none. */
  attorneyPayoutStatus?: "paid" | "pending_payout" | "none" | "error";
  attorneyTransferId?: string | null;
  /** Why the policy quote was not applied as-is. */
  adjustment?: "legacy_destination_charge" | "no_charge";
};
