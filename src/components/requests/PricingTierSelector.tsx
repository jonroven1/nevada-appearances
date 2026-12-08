"use client";

import { useMemo } from "react";
import { cn, formatCurrency, parsePacificDateTimeLocal } from "@/lib/utils";
import {
  DEPOSITION_TIER_EXPERIENCE,
  DEPOSITION_TIER_RATE_RANGE,
} from "@/lib/constants";
import {
  getTierMatchLabel,
  PRICING_TIER_LABELS,
  type PricingTier,
  type PricingTiers,
} from "@/lib/pricing";

interface PricingTierSelectorProps {
  tiers: PricingTiers;
  hearingDate?: string;
  depositionHours?: number;
  /** Which recommendation band the entered price currently falls in (display only). */
  activeTier?: PricingTier;
}

export function PricingTierSelector({
  tiers,
  hearingDate,
  depositionHours,
  activeTier,
}: PricingTierSelectorProps) {
  const hearing =
    (hearingDate ? parsePacificDateTimeLocal(hearingDate) : null) ??
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const options = useMemo(
    () =>
      [
        { tier: "minimum" as const, cents: tiers.minimumCents },
        { tier: "recommended" as const, cents: tiers.recommendedCents },
        { tier: "better_offer" as const, cents: tiers.betterOfferCents },
      ] as const,
    [tiers]
  );

  return (
    <div className="space-y-2">
      <p className="text-sm text-navy-600">
        {depositionHours
          ? `Market guidance for ${depositionHours} hour${depositionHours === 1 ? "" : "s"} at typical Nevada deposition rates by experience. Set your own price above — these are for reference only.`
          : "Market guidance for a single appearance (1–1.5 hours). Set your own price above — these are for reference only. Higher offers tend to fill faster."}
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {options.map(({ tier, cents }) => {
          const { title, description, matchScore } = PRICING_TIER_LABELS[tier];
          const tierDescription = depositionHours
            ? `${DEPOSITION_TIER_EXPERIENCE[tier]} · ${DEPOSITION_TIER_RATE_RANGE[tier]}`
            : description;
          const isActive = activeTier === tier;
          const hoursUntil = (hearing.getTime() - Date.now()) / (1000 * 60 * 60);
          const adjustedScore =
            hoursUntil < 24 && tier === "minimum"
              ? Math.max(15, matchScore - 20)
              : matchScore;

          return (
            <div
              key={tier}
              className={cn(
                "rounded-xl border p-4 text-left",
                isActive
                  ? "border-navy-400 bg-navy-50/80"
                  : "border-navy-200 bg-navy-50/40"
              )}
            >
              <p className="text-xs font-medium uppercase tracking-wide text-navy-500">
                {title}
              </p>
              <p className="mt-1 text-2xl font-bold text-navy-900">
                {formatCurrency(cents)}
              </p>
              <p className="mt-2 text-xs text-navy-600">{tierDescription}</p>
              <p
                className={cn(
                  "mt-2 text-xs font-medium",
                  adjustedScore >= 70
                    ? "text-green-700"
                    : adjustedScore >= 45
                      ? "text-amber-700"
                      : "text-red-700"
                )}
              >
                {getTierMatchLabel(adjustedScore)}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
