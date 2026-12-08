"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { RequireAuth, RequireOnboarding } from "@/components/auth/RequireAuth";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { ConnectPayoutsEmbedded } from "@/components/stripe/ConnectPayoutsEmbedded";
import { useAuth } from "@/contexts/AuthContext";
import { getFirebaseDb } from "@/lib/firebase/client";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { AttorneyEarning, EarningStatus } from "@/lib/types";

const EARNING_STATUS_LABELS: Partial<Record<EarningStatus, string>> = {
  held: "held — submit appearance report",
  report_submitted: "report submitted — releasing after firm review",
  disputed: "on hold — under admin review",
  admin_review: "report overdue — under admin review",
  releasing: "releasing",
  refunding: "refunding",
  pending_payout: "approved — pending payout setup",
};

type EmbeddedMode = "onboarding" | "management" | null;

function EarningsContent() {
  const { profile, getIdToken } = useAuth();
  const [earnings, setEarnings] = useState<AttorneyEarning[]>([]);
  const [payoutsEnabled, setPayoutsEnabled] = useState(
    Boolean(profile?.stripeConnectPayoutsEnabled)
  );
  const [taxReportingReady, setTaxReportingReady] = useState(
    Boolean(profile?.stripeConnectTaxReportingReady)
  );
  const [needsTaxInfo, setNeedsTaxInfo] = useState(false);
  const [hasAccount, setHasAccount] = useState(
    Boolean(profile?.stripeConnectAccountId)
  );
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [embeddedMode, setEmbeddedMode] = useState<EmbeddedMode>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!profile || profile.role !== "attorney") return;

    const db = getFirebaseDb();
    const q = query(
      collection(db, "earnings"),
      where("attorneyId", "==", profile.uid),
      orderBy("createdAt", "desc")
    );

    return onSnapshot(
      q,
      (snapshot) => {
        setEarnings(
          snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as AttorneyEarning)
        );
      },
      (err) => {
        console.error("Failed to load earnings:", err);
        setError(err.message);
      }
    );
  }, [profile]);

  const refreshStatus = async () => {
    if (!profile || profile.role !== "attorney") return;
    setLoadingStatus(true);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/stripe/connect/status", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load payout status.");
      setHasAccount(Boolean(data.accountId));
      setPayoutsEnabled(Boolean(data.payoutsEnabled));
      setTaxReportingReady(Boolean(data.taxReportingReady));
      setNeedsTaxInfo(Boolean(data.needsTaxInfo));
      if (data.payoutsEnabled && data.taxReportingReady) {
        setMessage(
          "Payouts and tax info are set. Each appearance fee transfers after you appear and submit the appearance report; we use Stripe for year-end 1099s."
        );
      } else if (data.payoutsEnabled && data.needsTaxInfo) {
        setMessage(
          "Bank account connected. Add your SSN or EIN below so we can issue your year-end 1099."
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load payout status.");
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    void refreshStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh on mount
  }, [profile?.uid]);

  const totals = useMemo(() => {
    const paid = earnings.filter((e) => e.status === "paid");
    const lifetimeCents = paid.reduce((sum, e) => sum + e.amountCents, 0);
    return { lifetimeCents, jobCount: paid.length };
  }, [earnings]);

  const setupComplete = payoutsEnabled && taxReportingReady;

  const openEmbedded = (mode: Exclude<EmbeddedMode, null>) => {
    setError(null);
    setMessage(null);
    setEmbeddedMode(mode);
  };

  const handleEmbeddedExit = async () => {
    setEmbeddedMode(null);
    setMessage("Checking whether payouts and tax info are complete…");
    await refreshStatus();
  };

  const openStripeDashboard = async () => {
    setActionLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/stripe/connect/login", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to open Stripe dashboard.");
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      throw new Error("No dashboard URL returned.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to open Stripe dashboard.");
    } finally {
      setActionLoading(false);
    }
  };

  if (!profile) return null;

  if (profile.role !== "attorney") {
    return (
      <Card>
        <h1 className="text-xl font-bold text-navy-900">Earnings</h1>
        <p className="mt-2 text-sm text-navy-600">
          Earnings and payouts are for appearance attorney accounts. Hiring
          accounts manage payment methods on the{" "}
          <Link href="/profile" className="font-medium underline">
            Profile
          </Link>{" "}
          page.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-navy-900">Earnings & payouts</h1>
          <RoleBadge role="attorney" />
        </div>
        <p className="mt-1 text-navy-600">
          Connect your bank account to get paid, provide your SSN or EIN for
          year-end 1099 tax forms, and track what you&apos;ve earned.
        </p>
      </div>

      <Card>
        <h2 className="text-lg font-semibold text-navy-900">Payouts & tax info</h2>
        <p className="mt-1 text-sm text-navy-600">
          Enter your bank details and tax ID (SSN for individuals, or EIN/TIN
          for a business) in the form below. We never store your SSN or EIN in
          Nevada Appearances — it stays with Stripe for 1099 filing.
        </p>
        {loadingStatus ? (
          <p className="mt-2 text-sm text-navy-600">Checking payout status…</p>
        ) : setupComplete && embeddedMode !== "management" ? (
          <>
            <p className="mt-3 text-sm text-green-700">
              Bank account connected and tax ID on file. You&apos;ll receive each
              appearance fee after you appear and submit the appearance report,
              and Stripe can support year-end 1099 forms.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button onClick={() => openEmbedded("management")} disabled={actionLoading}>
                Update bank or tax info
              </Button>
              <Button
                variant="outline"
                onClick={openStripeDashboard}
                disabled={actionLoading}
              >
                {actionLoading ? "Opening…" : "Open Stripe payouts dashboard"}
              </Button>
              <Button
                variant="outline"
                onClick={() => void refreshStatus()}
                disabled={actionLoading}
              >
                Refresh status
              </Button>
            </div>
          </>
        ) : (
          <>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-navy-600">
              <li>
                Bank / payouts:{" "}
                {payoutsEnabled ? (
                  <span className="font-medium text-green-700">Connected</span>
                ) : (
                  <span className="font-medium text-amber-800">Required</span>
                )}
              </li>
              <li>
                SSN or EIN for 1099s:{" "}
                {taxReportingReady ? (
                  <span className="font-medium text-green-700">On file</span>
                ) : needsTaxInfo || hasAccount ? (
                  <span className="font-medium text-amber-800">Still needed</span>
                ) : (
                  <span className="font-medium text-amber-800">Required</span>
                )}
              </li>
            </ul>
            {embeddedMode !== "onboarding" && (
              <div className="mt-4">
                <Button onClick={() => openEmbedded("onboarding")}>
                  {hasAccount
                    ? needsTaxInfo && payoutsEnabled
                      ? "Add SSN or EIN"
                      : "Continue payouts & tax setup"
                    : "Set up payouts & tax info"}
                </Button>
              </div>
            )}
          </>
        )}

        {embeddedMode && (
          <ConnectPayoutsEmbedded
            mode={embeddedMode}
            onExit={() => void handleEmbeddedExit()}
            onError={setError}
          />
        )}

        {embeddedMode === "management" && (
          <div className="mt-4">
            <Button
              variant="outline"
              onClick={() => {
                setEmbeddedMode(null);
                void refreshStatus();
              }}
            >
              Done updating
            </Button>
          </div>
        )}

        {message && <p className="mt-3 text-sm text-navy-700">{message}</p>}
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <p className="text-sm text-navy-500">Lifetime earnings</p>
          <p className="mt-1 text-2xl font-bold text-navy-900">
            {formatCurrency(totals.lifetimeCents)}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-navy-500">Jobs paid</p>
          <p className="mt-1 text-2xl font-bold text-navy-900">{totals.jobCount}</p>
        </Card>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-navy-900">Earnings history</h2>
        {earnings.length === 0 ? (
          <Card>
            <p className="text-sm text-navy-600">
              No earnings yet. After you accept a job, the firm pays and your fee
              is held until you appear and submit the appearance report — then it
              releases and shows as paid here.
            </p>
            <Link href="/dashboard" className="mt-4 inline-block">
              <Button variant="outline">Browse open requests</Button>
            </Link>
          </Card>
        ) : (
          earnings.map((earning) => (
            <Card key={earning.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 break-words">
                  <p className="font-semibold text-navy-900">
                    {earning.county || "Nevada"}
                    {earning.court ? ` — ${earning.court}` : ""}
                  </p>
                  {earning.caseName && (
                    <p className="mt-1 text-sm text-navy-600">{earning.caseName}</p>
                  )}
                  <p className="mt-1 text-sm text-navy-500">
                    {earning.hearingDate
                      ? `Hearing ${formatDate(earning.hearingDate.toDate())}`
                      : "Appearance job"}
                    {" · "}
                    <span className="inline-block first-letter:uppercase">
                      {earning.lateCancel && earning.status === "held"
                        ? "firm cancelled late — releasing"
                        : (EARNING_STATUS_LABELS[earning.status] ?? earning.status)}
                    </span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-navy-900">
                    {formatCurrency(earning.amountCents)}
                  </p>
                  <p className="text-xs text-navy-500">
                    {earning.lateCancel ? "late-cancellation payment" : "your payout"}
                  </p>
                </div>
              </div>
              <Link
                href={`/requests/${earning.requestId}`}
                className="mt-3 inline-block text-sm font-medium text-navy-800 hover:underline"
              >
                View request
              </Link>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

export default function EarningsPage() {
  return (
    <RequireAuth>
      <RequireOnboarding>
        <Header />
        <main className="mx-auto max-w-3xl px-4 py-10">
          <Suspense fallback={<Card>Loading earnings…</Card>}>
            <EarningsContent />
          </Suspense>
        </main>
        <Footer />
      </RequireOnboarding>
    </RequireAuth>
  );
}
