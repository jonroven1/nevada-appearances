"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/contexts/AuthContext";
import {
  getMatchScore,
  getPriceBoostSuggestion,
  getTierMatchLabel,
  type PriceBoostSuggestion,
} from "@/lib/pricing";
import { isPastExpiry } from "@/lib/request-expiry";
import { formatCurrency } from "@/lib/utils";
import type { AppearanceRequest } from "@/lib/types";

interface PriceBoostBannerProps {
  request: AppearanceRequest;
}

export function PriceBoostBanner({ request }: PriceBoostBannerProps) {
  const { getIdToken } = useAuth();
  const [boosting, setBoosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(interval);
  }, []);

  const suggestion = useMemo((): PriceBoostSuggestion | null => {
    if (!request.createdAt) return null;
    if (isPastExpiry(request, now)) return null;
    return getPriceBoostSuggestion(
      {
        status: request.status,
        pricingTier: request.pricingTier,
        budgetCents: request.budgetCents,
        recommendedBudgetCents: request.recommendedBudgetCents,
        betterOfferBudgetCents: request.betterOfferBudgetCents,
        hearingDate: request.hearingDate.toDate(),
        createdAt: request.createdAt.toDate(),
        boostCount: request.boostCount,
      },
      now
    );
  }, [request, now]);

  const matchScore = useMemo(
    () =>
      getMatchScore({
        budgetCents: request.budgetCents,
        recommendedBudgetCents: request.recommendedBudgetCents,
        pricingTier: request.pricingTier,
        hearingDate: request.hearingDate.toDate(),
        boostCount: request.boostCount,
      }),
    [request]
  );

  const applyBoost = useCallback(async () => {
    setBoosting(true);
    setError(null);

    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not authenticated.");

      const res = await fetch(`/api/requests/${request.id}/boost`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to boost offer.");
      }

      setDismissed(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to boost offer.");
    } finally {
      setBoosting(false);
    }
  }, [getIdToken, request.id]);

  if (request.status !== "open") return null;

  const scoreColor =
    matchScore >= 80
      ? "text-green-700 bg-green-50"
      : matchScore >= 55
        ? "text-amber-700 bg-amber-50"
        : "text-red-700 bg-red-50";

  return (
    <div className="space-y-3">
      <div className={`rounded-lg px-3 py-2 text-sm ${scoreColor}`}>
        <span className="font-medium">{getTierMatchLabel(matchScore)}</span>
      </div>

      {suggestion && !dismissed && (
        <div className="rounded-lg border border-gold-400 bg-gold-50 p-4">
          <div className="flex items-start gap-3">
            <TrendingUp className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" />
            <div className="flex-1">
              <p className="font-medium text-navy-900">Boost your offer</p>
              <p className="mt-1 text-sm text-navy-700">{suggestion.reason}</p>
              <p className="mt-2 text-sm text-navy-800">
                Suggested:{" "}
                <span className="font-semibold">
                  {formatCurrency(suggestion.suggestedTotalCents)} total
                </span>{" "}
                (+{formatCurrency(suggestion.increaseCents)} appearance fee)
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => void applyBoost()} disabled={boosting}>
                  {boosting ? "Boosting..." : "Boost offer now"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setDismissed(true)}
                  disabled={boosting}
                >
                  Dismiss
                </Button>
              </div>
              {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AttorneyOfferBadge({ request }: { request: AppearanceRequest }) {
  if (request.status !== "open") return null;

  const score = getMatchScore({
    budgetCents: request.budgetCents,
    recommendedBudgetCents: request.recommendedBudgetCents,
    pricingTier: request.pricingTier,
    hearingDate: request.hearingDate.toDate(),
    boostCount: request.boostCount,
  });

  if ((request.boostCount ?? 0) > 0) {
    return (
      <span className="inline-flex rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
        Boosted offer
      </span>
    );
  }

  if (score >= 80) {
    return (
      <span className="inline-flex rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
        Premium offer
      </span>
    );
  }

  return null;
}

export function MatchScoreBadge({ request }: { request: AppearanceRequest }) {
  if (request.status !== "open" || !request.createdAt) return null;

  const suggestion = getPriceBoostSuggestion({
    status: request.status,
    pricingTier: request.pricingTier,
    budgetCents: request.budgetCents,
    recommendedBudgetCents: request.recommendedBudgetCents,
    betterOfferBudgetCents: request.betterOfferBudgetCents,
    hearingDate: request.hearingDate.toDate(),
    createdAt: request.createdAt.toDate(),
    boostCount: request.boostCount,
  });

  if (!suggestion) return null;

  return (
    <span className="inline-flex rounded-full bg-gold-100 px-2 py-0.5 text-xs font-medium text-gold-800">
      Boost suggested
    </span>
  );
}
