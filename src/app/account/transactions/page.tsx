"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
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
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAuth } from "@/contexts/AuthContext";
import { getFirebaseDb } from "@/lib/firebase/client";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { AppearanceRequest } from "@/lib/types";

function isChargedRequest(request: AppearanceRequest) {
  return (
    Boolean(request.stripePaymentIntentId) ||
    request.status === "matched" ||
    request.status === "completed" ||
    request.status === "processing"
  );
}

function TransactionHistoryContent() {
  const { profile } = useAuth();
  const [requests, setRequests] = useState<AppearanceRequest[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile || profile.role !== "firm") return;

    const db = getFirebaseDb();
    const q = query(
      collection(db, "appearance_requests"),
      where("firmId", "==", profile.uid),
      orderBy("createdAt", "desc")
    );

    return onSnapshot(
      q,
      (snapshot) => {
        setRequests(
          snapshot.docs.map(
            (docSnap) => ({ id: docSnap.id, ...docSnap.data() }) as AppearanceRequest
          )
        );
        setLoadError(null);
      },
      (error) => {
        console.error("Failed to load transactions:", error);
        setLoadError(error.message);
      }
    );
  }, [profile]);

  const transactions = useMemo(
    () => requests.filter(isChargedRequest),
    [requests]
  );

  const totals = useMemo(() => {
    const settled = transactions.filter(
      (r) => r.status === "matched" || r.status === "completed"
    );
    const spentCents = settled.reduce((sum, r) => sum + r.totalCents, 0);
    return { spentCents, chargeCount: settled.length };
  }, [transactions]);

  if (!profile) return null;

  if (profile.role !== "firm") {
    return (
      <Card>
        <p className="text-sm text-navy-600">
          Transaction history is for hiring accounts.{" "}
          <Link href="/account" className="font-medium underline">
            Back to account
          </Link>
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-navy-500">
          <Link href="/account" className="hover:underline">
            Account
          </Link>
          {" / "}
          Transactions
        </p>
        <h1 className="mt-1 text-2xl font-bold text-navy-900">Transaction history</h1>
        <p className="mt-1 text-navy-600">
          Charges when an appearance attorney accepts your request.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <p className="text-sm text-navy-500">Total charged</p>
          <p className="mt-1 text-2xl font-bold text-navy-900">
            {formatCurrency(totals.spentCents)}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-navy-500">Matched jobs charged</p>
          <p className="mt-1 text-2xl font-bold text-navy-900">{totals.chargeCount}</p>
        </Card>
      </div>

      {loadError && (
        <Card>
          <p className="text-sm text-red-600">{loadError}</p>
        </Card>
      )}

      {!loadError && transactions.length === 0 ? (
        <Card>
          <p className="text-navy-600">
            No charges yet. You&apos;re only billed when an attorney accepts a
            request.
          </p>
          <Link href="/account/requests" className="mt-4 inline-block">
            <Button variant="outline">View request history</Button>
          </Link>
        </Card>
      ) : (
        <div className="space-y-3">
          {transactions.map((request) => (
            <Link key={request.id} href={`/requests/${request.id}`}>
              <Card className="transition hover:border-navy-300">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 break-words">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold text-navy-900">
                        {request.county} — {request.court}
                      </h2>
                      <StatusBadge status={request.status} />
                    </div>
                    <p className="mt-1 text-sm text-navy-600">
                      {request.attorneyName
                        ? `Attorney: ${request.attorneyName}`
                        : "Payment processing"}
                      {request.acceptedAt
                        ? ` · ${formatDate(request.acceptedAt.toDate())}`
                        : ""}
                    </p>
                    {request.caseName && (
                      <p className="mt-1 text-sm text-navy-500">{request.caseName}</p>
                    )}
                    <p className="mt-2 text-xs text-navy-500">
                      Appearance fee {formatCurrency(request.budgetCents)}
                      {" · "}
                      Matched booking fee {formatCurrency(request.platformFeeCents)}
                      {(request.cardProcessingFeeCents ?? 0) > 0
                        ? ` · Card processing ${formatCurrency(request.cardProcessingFeeCents ?? 0)}`
                        : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-navy-900">
                      {formatCurrency(request.totalCents)}
                    </p>
                    <p className="text-xs text-navy-500">
                      {request.status === "processing" ? "charging…" : "charged"}
                    </p>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AccountTransactionsPage() {
  return (
    <RequireAuth>
      <RequireOnboarding>
        <Header />
        <main className="mx-auto max-w-3xl px-4 py-10">
          <TransactionHistoryContent />
        </main>
        <Footer />
      </RequireOnboarding>
    </RequireAuth>
  );
}
