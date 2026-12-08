"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { RequireAuth, RequireOnboarding } from "@/components/auth/RequireAuth";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConnectPayoutsEmbedded } from "@/components/stripe/ConnectPayoutsEmbedded";
import { useAuth } from "@/contexts/AuthContext";
import {
  PendingReviewBanner,
  useAttorneyVerificationStatus,
} from "@/components/attorneys/PendingReviewBanner";

function PayoutsOnboardingContent() {
  const { profile, getIdToken } = useAuth();
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const { approved, loading: verificationLoading } =
    useAttorneyVerificationStatus();

  useEffect(() => {
    if (profile && profile.role !== "attorney") {
      router.replace("/dashboard");
    }
  }, [profile, router]);

  const refreshAndMaybeContinue = async () => {
    setMessage("Checking whether payouts and tax info are complete…");
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/stripe/connect/status", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load payout status.");
      if (data.payoutsEnabled && data.taxReportingReady) {
        router.push("/dashboard");
        return;
      }
      setShowForm(false);
      setMessage(
        data.payoutsEnabled && data.needsTaxInfo
          ? "Bank connected. Continue below to add your SSN or EIN for 1099s."
          : "Setup isn’t finished yet. Continue below to complete bank and tax details."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load payout status."
      );
    }
  };

  if (!profile || profile.role !== "attorney") {
    return <Card>Loading…</Card>;
  }

  if (verificationLoading) {
    return <Card>Loading…</Card>;
  }

  if (!approved) {
    return (
      <div className="space-y-4">
        <PendingReviewBanner />
        <Card>
          <p className="text-sm text-navy-600">
            Payout setup unlocks after an admin approves your State Bar license.
          </p>
          <Link href="/dashboard" className="mt-4 inline-block">
            <Button variant="outline">Back to dashboard</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <Card>
      <p className="text-sm font-medium uppercase tracking-wide text-navy-500">
        Optional until first accept
      </p>
      <h1 className="mt-1 text-2xl font-bold text-navy-900">
        Connect payouts
      </h1>
      <p className="mt-2 text-sm text-navy-600">
        You can browse open jobs now and set this up when you accept your first
        appearance. Or finish early here — bank details and SSN/EIN for 1099s,
        about 3 minutes.
      </p>
      <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-navy-600">
        <li>You keep 100% of the posted appearance fee on each accepted job</li>
        <li>Hiring firms pay the matched booking fee on top — not deducted from you</li>
        <li>Tax ID stays with Stripe; we never store your SSN/EIN</li>
      </ul>
      {message && <p className="mt-4 text-sm text-navy-700">{message}</p>}
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {showForm ? (
        <ConnectPayoutsEmbedded
          mode="onboarding"
          onExit={() => void refreshAndMaybeContinue()}
          onError={setError}
        />
      ) : (
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => setShowForm(true)}>
            Set up payouts & tax info
          </Button>
          <Button
            variant="outline"
            onClick={() => router.push("/dashboard")}
          >
            Browse jobs first
          </Button>
        </div>
      )}

      <p className="mt-4 text-xs text-navy-500">
        You can also finish anytime from{" "}
        <Link href="/earnings" className="underline">
          Earnings
        </Link>
        , or when you accept a job.
      </p>
    </Card>
  );
}

export default function OnboardingPayoutsPage() {
  return (
    <RequireAuth>
      <RequireOnboarding>
        <Header />
        <main className="mx-auto max-w-3xl px-4 py-16">
          <Suspense fallback={<Card>Loading…</Card>}>
            <PayoutsOnboardingContent />
          </Suspense>
        </main>
        <Footer />
      </RequireOnboarding>
    </RequireAuth>
  );
}
