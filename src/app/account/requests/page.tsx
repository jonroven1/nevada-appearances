"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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

function RequestHistoryContent() {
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
        console.error("Failed to load request history:", error);
        setLoadError(error.message);
      }
    );
  }, [profile]);

  if (!profile) return null;

  if (profile.role !== "firm") {
    return (
      <Card>
        <p className="text-sm text-navy-600">
          Request history is for hiring accounts.{" "}
          <Link href="/account" className="font-medium underline">
            Back to account
          </Link>
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-navy-500">
            <Link href="/account" className="hover:underline">
              Account
            </Link>
            {" / "}
            Request history
          </p>
          <h1 className="mt-1 text-2xl font-bold text-navy-900">Request history</h1>
          <p className="mt-1 text-navy-600">
            Every appearance request submitted by your firm.
          </p>
        </div>
        <Link href="/requests/new">
          <Button>New request</Button>
        </Link>
      </div>

      {loadError && (
        <Card>
          <p className="text-sm text-red-600">{loadError}</p>
        </Card>
      )}

      {!loadError && requests.length === 0 ? (
        <Card>
          <p className="text-navy-600">No requests yet.</p>
          <Link href="/requests/new" className="mt-4 inline-block">
            <Button>Submit a request</Button>
          </Link>
        </Card>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => (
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
                      {request.hearingType} · Hearing{" "}
                      {formatDate(request.hearingDate.toDate())}
                    </p>
                    {request.caseName && (
                      <p className="mt-1 text-sm text-navy-500">{request.caseName}</p>
                    )}
                    <p className="mt-1 text-xs text-navy-500">
                      Submitted {formatDate(request.createdAt.toDate())}
                      {request.attorneyName ? ` · Matched with ${request.attorneyName}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-navy-900">
                      {formatCurrency(request.totalCents)}
                    </p>
                    <p className="text-xs text-navy-500">incl. matched booking fee</p>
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

export default function AccountRequestsPage() {
  return (
    <RequireAuth>
      <RequireOnboarding>
        <Header />
        <main className="mx-auto max-w-3xl px-4 py-10">
          <RequestHistoryContent />
        </main>
        <Footer />
      </RequireOnboarding>
    </RequireAuth>
  );
}
