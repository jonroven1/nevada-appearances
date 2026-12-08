import { describe, expect, it } from "vitest";
import {
  cancellationDeadlines,
  cancellationTierFor,
  cancellationTierLabel,
  computeCancellationQuote,
  LATE_CANCEL_POLICY_EFFECTIVE_AT_MS,
} from "@/lib/cancellation-policy";
import { calculateFees, calculatePricingTiers } from "@/lib/pricing";

const HOUR = 60 * 60 * 1000;
// 9:00 AM PT on a Tuesday, well after the policy effective date.
const HEARING = Date.parse("2026-12-29T17:00:00Z");
const ACCEPTED_EARLY = HEARING - 10 * 24 * HOUR;

// $150 fee + $19.99 booking fee + $5.23 card processing = $175.22
const fees = calculateFees(15000);
const amounts = {
  appearanceFeeCents: 15000,
  platformFeeCents: fees.platformFeeCents,
  cardProcessingFeeCents: fees.cardProcessingFeeCents,
  totalCents: fees.totalCents,
};

function quoteAt(hoursBefore: number, acceptedAtMs: number | null = ACCEPTED_EARLY, extra = {}) {
  const result = computeCancellationQuote({
    ...amounts,
    now: HEARING - hoursBefore * HOUR,
    hearingMs: HEARING,
    acceptedAtMs,
    ...extra,
  });
  if (!result.ok) throw new Error(result.reason);
  return result.quote;
}

describe("fee fixture", () => {
  it("matches the checkout breakdown", () => {
    expect(fees).toMatchObject({ platformFeeCents: 1999, cardProcessingFeeCents: 523, totalCents: 17522 });
  });
});

describe("cancellationTierFor", () => {
  const tier = (hoursBefore: number, acceptedAtMs: number | null = ACCEPTED_EARLY) =>
    cancellationTierFor({ now: HEARING - hoursBefore * HOUR, hearingMs: HEARING, acceptedAtMs });

  it("full refund strictly more than 48h out", () => {
    expect(tier(72)).toBe("full");
    expect(tier(48.01)).toBe("full");
  });

  it("25% tier from 24h through 48h", () => {
    expect(tier(48)).toBe("late_25");
    expect(tier(30)).toBe("late_25");
    expect(tier(24)).toBe("late_25");
  });

  it("50% tier under 24h, until the hearing starts", () => {
    expect(tier(23.99)).toBe("late_50");
    expect(tier(0.01)).toBe("late_50");
  });

  it("no tier at or after the hearing start", () => {
    expect(tier(0)).toBeNull();
    expect(tier(-1)).toBeNull();
  });

  it("2h grace after acceptance when the hearing is more than 24h away", () => {
    const acceptedAt = HEARING - 30 * HOUR;
    expect(cancellationTierFor({ now: acceptedAt + HOUR, hearingMs: HEARING, acceptedAtMs: acceptedAt })).toBe("grace");
    expect(cancellationTierFor({ now: acceptedAt + 2 * HOUR, hearingMs: HEARING, acceptedAtMs: acceptedAt })).toBe("grace");
    expect(
      cancellationTierFor({ now: acceptedAt + 2 * HOUR + 1, hearingMs: HEARING, acceptedAtMs: acceptedAt })
    ).toBe("late_25");
  });

  it("no grace when the hearing is 24h away or less", () => {
    const acceptedAt = HEARING - 20 * HOUR;
    expect(cancellationTierFor({ now: acceptedAt + HOUR, hearingMs: HEARING, acceptedAtMs: acceptedAt })).toBe("late_50");
    const acceptedAt25 = HEARING - 25 * HOUR;
    // 1.5h after accept → 23.5h before hearing: grace no longer applies.
    expect(
      cancellationTierFor({ now: acceptedAt25 + 1.5 * HOUR, hearingMs: HEARING, acceptedAtMs: acceptedAt25 })
    ).toBe("late_50");
  });

  it("grandfathers bookings accepted before the effective time (and legacy docs without acceptedAt)", () => {
    const before = LATE_CANCEL_POLICY_EFFECTIVE_AT_MS - 1;
    const hearing = LATE_CANCEL_POLICY_EFFECTIVE_AT_MS + 10 * HOUR;
    expect(cancellationTierFor({ now: hearing - HOUR, hearingMs: hearing, acceptedAtMs: before })).toBe("grandfathered");
    expect(cancellationTierFor({ now: hearing - HOUR, hearingMs: hearing, acceptedAtMs: null })).toBe("grandfathered");
    expect(
      cancellationTierFor({ now: hearing - HOUR, hearingMs: hearing, acceptedAtMs: LATE_CANCEL_POLICY_EFFECTIVE_AT_MS })
    ).toBe("late_50");
  });

  it("admin override wins before the hearing, but not after it starts", () => {
    expect(
      cancellationTierFor({ now: HEARING - HOUR, hearingMs: HEARING, acceptedAtMs: ACCEPTED_EARLY, adminFullRefund: true })
    ).toBe("admin_full");
    expect(
      cancellationTierFor({ now: HEARING, hearingMs: HEARING, acceptedAtMs: ACCEPTED_EARLY, adminFullRefund: true })
    ).toBeNull();
  });

  it("uses absolute instants across the DST change (Pacific)", () => {
    // DST ends Nov 1, 2026 at 2:00 AM PDT. Hearing 9:00 AM PST Nov 2 = 17:00Z.
    const hearing = Date.parse("2026-11-02T17:00:00Z");
    // 9:00 AM PDT Oct 31 = 16:00Z → 49 wall-clock-ish hours, 49 real hours.
    expect(
      cancellationTierFor({
        now: Date.parse("2026-10-31T16:00:00Z"),
        hearingMs: hearing,
        acceptedAtMs: Date.parse("2026-10-01T16:00:00Z"),
        policyEffectiveAtMs: 0,
      })
    ).toBe("full");
  });
});

describe("computeCancellationQuote", () => {
  it("full-refund tiers return the whole charge and pay the attorney nothing", () => {
    for (const q of [
      quoteAt(72),
      quoteAt(30, HEARING - 31 * HOUR), // grace
      quoteAt(5, LATE_CANCEL_POLICY_EFFECTIVE_AT_MS - HOUR), // grandfathered
      quoteAt(5, ACCEPTED_EARLY, { adminFullRefund: true }),
    ]) {
      expect(q).toMatchObject({
        attorneyShareCents: 0,
        firmRefundCents: 17522,
        retainedPlatformFeeCents: 0,
        retainedCardProcessingCents: 0,
      });
    }
  });

  it("$150 fee cancelled 30h out: attorney $37.50, $112.50 of the fee refunded", () => {
    const q = quoteAt(30);
    expect(q.tier).toBe("late_25");
    expect(q.attorneySharePercent).toBe(25);
    expect(q.attorneyShareCents).toBe(3750);
    expect(q.retainedPlatformFeeCents).toBe(1999);
    // 2.9% × ($19.99 + $37.50) + $0.30 = $1.97 kept; $3.26 of the $5.23 refunded.
    expect(q.retainedCardProcessingCents).toBe(197);
    expect(q.firmRefundCents).toBe(11250 + (523 - 197));
    expect(q.firmRefundCents).toBe(11576);
  });

  it("under 24h: attorney gets 50% of the fee", () => {
    const q = quoteAt(10);
    expect(q.tier).toBe("late_50");
    expect(q.attorneyShareCents).toBe(7500);
    expect(q.retainedCardProcessingCents).toBe(305);
    expect(q.firmRefundCents).toBe(7500 + (523 - 305));
  });

  it("every cent is accounted for", () => {
    for (const fee of [10000, 12550, 15000, 22500, 33333, 1_000_000]) {
      const f = calculateFees(fee);
      for (const hoursBefore of [72, 30, 10]) {
        const r = computeCancellationQuote({
          appearanceFeeCents: fee,
          platformFeeCents: f.platformFeeCents,
          cardProcessingFeeCents: f.cardProcessingFeeCents,
          totalCents: f.totalCents,
          now: HEARING - hoursBefore * HOUR,
          hearingMs: HEARING,
          acceptedAtMs: ACCEPTED_EARLY,
        });
        if (!r.ok) throw new Error(r.reason);
        const q = r.quote;
        expect(Number.isInteger(q.attorneyShareCents)).toBe(true);
        expect(Number.isInteger(q.firmRefundCents)).toBe(true);
        expect(
          q.firmRefundCents + q.attorneyShareCents + q.retainedPlatformFeeCents + q.retainedCardProcessingCents
        ).toBe(f.totalCents);
        expect(q.firmRefundCents).toBeGreaterThan(0);
        expect(q.retainedCardProcessingCents).toBeLessThanOrEqual(f.cardProcessingFeeCents);
      }
    }
  });

  it("rounds a half-cent share to the nearest cent", () => {
    const f = calculateFees(12550);
    const r = computeCancellationQuote({
      appearanceFeeCents: 12550,
      platformFeeCents: f.platformFeeCents,
      cardProcessingFeeCents: f.cardProcessingFeeCents,
      totalCents: f.totalCents,
      now: HEARING - 30 * HOUR,
      hearingMs: HEARING,
      acceptedAtMs: ACCEPTED_EARLY,
    });
    expect(r.ok && r.quote.attorneyShareCents).toBe(3138);
  });

  it("derives card processing from the total on legacy docs", () => {
    const r = computeCancellationQuote({
      ...amounts,
      cardProcessingFeeCents: undefined,
      now: HEARING - 30 * HOUR,
      hearingMs: HEARING,
      acceptedAtMs: ACCEPTED_EARLY,
    });
    expect(r.ok && r.quote.firmRefundCents).toBe(11576);
  });

  it("rejects cancellation after the hearing starts and bad amounts", () => {
    expect(
      computeCancellationQuote({ ...amounts, now: HEARING, hearingMs: HEARING, acceptedAtMs: ACCEPTED_EARLY })
    ).toMatchObject({ ok: false, code: "hearing_started" });
    expect(
      computeCancellationQuote({ ...amounts, totalCents: 100, now: HEARING - HOUR, hearingMs: HEARING, acceptedAtMs: null })
    ).toMatchObject({ ok: false, code: "invalid_amounts" });
  });
});

describe("depositions (hourly) use the same tiers", () => {
  // 8-hour in-person LA deposition starting 9:00 AM PT; the charged fee is
  // expected hours × hourly rate (with location multipliers).
  const depoStart = HEARING;
  const tiers = calculatePricingTiers({
    appearanceType: "deposition",
    hearingType: "Deposition",
    county: "Clark",
    hearingDate: new Date(depoStart),
    isRemote: false,
    depositionHours: 8,
  });
  const fee = tiers.recommendedCents;
  const f = calculateFees(fee);
  const depoQuote = (hoursBefore: number) => {
    const r = computeCancellationQuote({
      appearanceFeeCents: fee,
      platformFeeCents: f.platformFeeCents,
      cardProcessingFeeCents: f.cardProcessingFeeCents,
      totalCents: f.totalCents,
      now: depoStart - hoursBefore * HOUR,
      hearingMs: depoStart,
      acceptedAtMs: ACCEPTED_EARLY,
    });
    if (!r.ok) throw new Error(r.reason);
    return r.quote;
  };

  it("prices 8 hours, not a flat hearing fee", () => {
    const fourHour = calculatePricingTiers({
      appearanceType: "deposition",
      hearingType: "Deposition",
      county: "Clark",
      hearingDate: new Date(depoStart),
      isRemote: false,
      depositionHours: 4,
    });
    expect(fee).toBeGreaterThan(fourHour.recommendedCents);
  });

  it("applies 48/24h cutoffs measured from the deposition start", () => {
    expect(depoQuote(49)).toMatchObject({ tier: "full", attorneyShareCents: 0, firmRefundCents: f.totalCents });
    expect(depoQuote(30)).toMatchObject({ tier: "late_25", attorneyShareCents: Math.round(fee * 0.25) });
    expect(depoQuote(3)).toMatchObject({ tier: "late_50", attorneyShareCents: Math.round(fee * 0.5) });
  });

  it("keeps only the booking fee, the share, and card processing on those", () => {
    const q = depoQuote(30);
    expect(q.retainedPlatformFeeCents).toBe(f.platformFeeCents);
    expect(q.firmRefundCents + q.attorneyShareCents + q.retainedPlatformFeeCents + q.retainedCardProcessingCents).toBe(
      f.totalCents
    );
    expect(q.firmRefundCents).toBeGreaterThan(fee - q.attorneyShareCents);
  });
});

describe("cancellationDeadlines", () => {
  it("reports the 48h and 24h cutoffs, and a grace window only when it extends a full refund", () => {
    const d = cancellationDeadlines({ hearingMs: HEARING, acceptedAtMs: ACCEPTED_EARLY });
    expect(d.fullRefundEndsAtMs).toBe(HEARING - 48 * HOUR);
    expect(d.veryLateStartsAtMs).toBe(HEARING - 24 * HOUR);
    expect(d.graceEndsAtMs).toBeNull();

    const late = cancellationDeadlines({ hearingMs: HEARING, acceptedAtMs: HEARING - 30 * HOUR });
    expect(late.graceEndsAtMs).toBe(HEARING - 28 * HOUR);

    const tight = cancellationDeadlines({ hearingMs: HEARING, acceptedAtMs: HEARING - 25 * HOUR });
    expect(tight.graceEndsAtMs).toBe(HEARING - 24 * HOUR);
  });
});

describe("cancellationTierLabel", () => {
  it("names the deposition for deposition bookings", () => {
    expect(cancellationTierLabel("late_50", "deposition")).toBe(
      "Late cancellation (less than 24 hours before the deposition)"
    );
    expect(cancellationTierLabel("late_25", "hearing")).toBe("Late cancellation (24–48 hours before the hearing)");
  });
});
