import {
  DEPOSITION_HOURLY_CENTS_BY_TIER,
  HEARING_TYPE_GROUPS,
  PLATFORM_FEE_CENTS,
} from "./constants";
import { calculateCardProcessingFeeCents } from "./card-processing";
import type { AppearanceType, HearingType } from "./types";

export type PricingTier = "minimum" | "recommended" | "better_offer";

export interface PricingTiers {
  minimumCents: number;
  recommendedCents: number;
  betterOfferCents: number;
}

const BASE_CENTS_BY_APPEARANCE: Record<AppearanceType, number> = {
  hearing: 15000,
  deposition: 22500,
};

const COUNTY_MULTIPLIER: Record<string, number> = {
  Clark: 1.1,
  Washoe: 1.05,
  "Carson City": 1.0,
  Douglas: 1.0,
};

/** Pricing weight by Nevada calendar category. */
const HEARING_GROUP_MULTIPLIER: Record<
  (typeof HEARING_TYPE_GROUPS)[number]["label"],
  number
> = {
  "Case management": 1.0,
  "Orders to show cause": 1.05,
  "Law and motion": 1.1,
  Discovery: 1.1,
  "Dispositive motions": 1.2,
  "Emergency relief": 1.15,
  Settlement: 1.05,
  "Class actions": 1.15,
  "Trial and evidence": 1.25,
  Postjudgment: 1.1,
  "Workers' compensation (Hearings Division)": 1.1,
  "Family law": 1.05,
  "Probate and guardianship": 1.05,
  Criminal: 1.1,
  "Juvenile dependency": 1.1,
  "Small claims and eviction": 1.05,
  Appeals: 1.2,
  Other: 1.0,
};

/** Labels stored on requests that are not selectable hearing types. */
const LEGACY_HEARING_MULTIPLIER: Record<string, number> = {
  Deposition: 1.1,
  Other: 1.0,
};

const HEARING_TYPE_TO_GROUP = new Map<string, (typeof HEARING_TYPE_GROUPS)[number]["label"]>(
  HEARING_TYPE_GROUPS.flatMap((group) =>
    group.types.map((type) => [type, group.label] as const)
  )
);

function getHearingMultiplier(hearingType: string): number {
  const group = HEARING_TYPE_TO_GROUP.get(hearingType);
  if (group) return HEARING_GROUP_MULTIPLIER[group];
  return LEGACY_HEARING_MULTIPLIER[hearingType] ?? 1.0;
}

function roundToIncrement(cents: number, increment = 2500): number {
  return Math.round(cents / increment) * increment;
}

function getLeadTimeMultiplier(hearingDate: Date): number {
  const hoursUntil = (hearingDate.getTime() - Date.now()) / (1000 * 60 * 60);
  if (hoursUntil < 24) return 1.25;
  if (hoursUntil < 48) return 1.15;
  if (hoursUntil < 72) return 1.05;
  return 1.0;
}

function applyLocationMultipliers(
  baseCents: number,
  input: {
    county: string;
    hearingType: HearingType | string;
    hearingDate: Date;
    isRemote: boolean;
  }
): number {
  const countyMultiplier = COUNTY_MULTIPLIER[input.county] ?? 1.0;
  const hearingMultiplier = getHearingMultiplier(input.hearingType);
  const leadTimeMultiplier = getLeadTimeMultiplier(input.hearingDate);
  const remoteMultiplier = input.isRemote ? 0.95 : 1.0;

  return roundToIncrement(
    baseCents * countyMultiplier * hearingMultiplier * leadTimeMultiplier * remoteMultiplier
  );
}

function calculateDepositionPricingTiers(input: {
  county: string;
  hearingType: HearingType | string;
  hearingDate: Date;
  isRemote: boolean;
  depositionHours?: number;
}): PricingTiers {
  const hours = input.depositionHours ?? 2;

  const minimum = applyLocationMultipliers(
    hours * DEPOSITION_HOURLY_CENTS_BY_TIER.minimum,
    input
  );
  const recommended = applyLocationMultipliers(
    hours * DEPOSITION_HOURLY_CENTS_BY_TIER.recommended,
    input
  );
  const betterOffer = applyLocationMultipliers(
    hours * DEPOSITION_HOURLY_CENTS_BY_TIER.better_offer,
    input
  );

  return {
    minimumCents: Math.max(minimum, 10000),
    recommendedCents: Math.max(recommended, 12500),
    betterOfferCents: Math.max(betterOffer, 15000),
  };
}

export function calculatePricingTiers(input: {
  appearanceType: AppearanceType;
  hearingType: HearingType | string;
  county: string;
  hearingDate: Date;
  isRemote: boolean;
  depositionHours?: number;
}): PricingTiers {
  if (input.appearanceType === "deposition") {
    return calculateDepositionPricingTiers(input);
  }

  const base = BASE_CENTS_BY_APPEARANCE[input.appearanceType];
  const recommended = applyLocationMultipliers(base, input);
  const minimum = roundToIncrement(recommended * 0.85);
  const betterOffer = roundToIncrement(recommended * 1.2);

  return {
    minimumCents: Math.max(minimum, 10000),
    recommendedCents: Math.max(recommended, 12500),
    betterOfferCents: Math.max(betterOffer, 15000),
  };
}

export function budgetFromTier(tiers: PricingTiers, tier: PricingTier): number {
  switch (tier) {
    case "minimum":
      return tiers.minimumCents;
    case "better_offer":
      return tiers.betterOfferCents;
    default:
      return tiers.recommendedCents;
  }
}

/** Absolute floor for a firm-set appearance fee ($100). */
export const MIN_APPEARANCE_FEE_CENTS = 10000;

/** Absolute ceiling for a firm-set appearance fee ($10,000). */
export const MAX_APPEARANCE_FEE_CENTS = 1_000_000;

/** Map a custom budget onto the closest recommendation band (for match scoring / boosts). */
export function tierFromBudget(
  tiers: PricingTiers,
  budgetCents: number
): PricingTier {
  if (budgetCents >= tiers.betterOfferCents) return "better_offer";
  if (budgetCents >= tiers.recommendedCents) return "recommended";
  return "minimum";
}

export function calculateFees(budgetCents: number) {
  const platformFeeCents = PLATFORM_FEE_CENTS;
  const subtotalCents = budgetCents + platformFeeCents;
  const cardProcessingFeeCents = calculateCardProcessingFeeCents(subtotalCents);
  const totalCents = subtotalCents + cardProcessingFeeCents;
  return {
    platformFeeCents,
    cardProcessingFeeCents,
    subtotalCents,
    totalCents,
  };
}

export const PRICING_TIER_LABELS: Record<
  PricingTier,
  { title: string; description: string; matchScore: number }
> = {
  minimum: {
    title: "Minimum",
    description: "Lowest offer — may take longer to fill",
    matchScore: 35,
  },
  recommended: {
    title: "Recommended",
    description: "Based on time, location & complexity",
    matchScore: 70,
  },
  better_offer: {
    title: "Better offer",
    description: "Highest likelihood of a quick fill",
    matchScore: 90,
  },
};

export interface PriceBoostSuggestion {
  shouldSuggest: boolean;
  reason: string;
  matchScore: number;
  suggestedBudgetCents: number;
  suggestedTier: PricingTier;
  suggestedTotalCents: number;
  increaseCents: number;
}

const SUGGEST_BOOST_MINUTES: Record<PricingTier, number> = {
  minimum: 10,
  recommended: 45,
  better_offer: 120,
};

export function getMatchScore(input: {
  budgetCents: number;
  recommendedBudgetCents: number;
  pricingTier: PricingTier;
  hearingDate: Date;
  boostCount?: number;
}): number {
  const ratio = input.budgetCents / input.recommendedBudgetCents;
  let score = PRICING_TIER_LABELS[input.pricingTier].matchScore;

  score += Math.min(15, Math.round((ratio - 1) * 30));
  score += Math.min(10, (input.boostCount ?? 0) * 5);

  const hoursUntil = (input.hearingDate.getTime() - Date.now()) / (1000 * 60 * 60);
  if (hoursUntil < 24) score -= 15;
  else if (hoursUntil < 48) score -= 8;

  return Math.max(0, Math.min(100, score));
}

export function getNextBoostBudget(request: {
  pricingTier: PricingTier;
  budgetCents: number;
  recommendedBudgetCents: number;
  betterOfferBudgetCents: number;
  boostCount?: number;
}): { budgetCents: number; tier: PricingTier } {
  if (request.pricingTier === "minimum") {
    return { budgetCents: request.recommendedBudgetCents, tier: "recommended" };
  }
  if (request.pricingTier === "recommended") {
    return { budgetCents: request.betterOfferBudgetCents, tier: "better_offer" };
  }

  const extraBoosts = request.boostCount ?? 0;
  const multiplier = 1 + 0.15 * (extraBoosts + 1);
  return {
    budgetCents: roundToIncrement(request.betterOfferBudgetCents * multiplier),
    tier: "better_offer",
  };
}

export function getPriceBoostSuggestion(
  request: {
    status: string;
    pricingTier: PricingTier;
    budgetCents: number;
    recommendedBudgetCents: number;
    betterOfferBudgetCents: number;
    hearingDate: Date;
    createdAt: Date;
    boostCount?: number;
  },
  now = new Date()
): PriceBoostSuggestion | null {
  if (request.status !== "open") return null;

  const minutesOpen = (now.getTime() - request.createdAt.getTime()) / (1000 * 60);
  const matchScore = getMatchScore({
    budgetCents: request.budgetCents,
    recommendedBudgetCents: request.recommendedBudgetCents,
    pricingTier: request.pricingTier,
    hearingDate: request.hearingDate,
    boostCount: request.boostCount,
  });

  const next = getNextBoostBudget(request);
  const { totalCents } = calculateFees(next.budgetCents);

  if (next.budgetCents <= request.budgetCents) return null;

  const suggestThreshold = SUGGEST_BOOST_MINUTES[request.pricingTier];
  const shouldSuggest =
    matchScore < 55 || minutesOpen >= suggestThreshold;

  if (!shouldSuggest) return null;

  let reason = "Increase your offer to attract more attorneys.";
  if (request.pricingTier === "minimum") {
    reason = "Minimum offers often take longer to match in this market.";
  } else if (request.pricingTier === "recommended") {
    reason = "A higher offer can significantly improve your match rate.";
  } else if (minutesOpen >= suggestThreshold) {
    reason = "Still no match — a boosted offer helps attorneys prioritize your request.";
  }

  return {
    shouldSuggest,
    reason,
    matchScore,
    suggestedBudgetCents: next.budgetCents,
    suggestedTier: next.tier,
    suggestedTotalCents: totalCents,
    increaseCents: next.budgetCents - request.budgetCents,
  };
}

export function getTierMatchLabel(score: number): string {
  if (score >= 80) return "Strong offer for this market";
  if (score >= 55) return "Competitive offer for this market";
  return "Offer may take longer to fill";
}

