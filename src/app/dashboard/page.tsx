"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { RequireAuth, RequireOnboarding } from "@/components/auth/RequireAuth";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import {
  AttorneyOfferBadge,
  MatchScoreBadge,
} from "@/components/requests/PriceBoostBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { useAuth } from "@/contexts/AuthContext";
import { getFirebaseDb } from "@/lib/firebase/client";
import { ROLE_COPY } from "@/lib/constants";
import { isPlatformAdminProfile } from "@/lib/admin-client";
import { attorneyMatchesRequest } from "@/lib/matching";
import { isPastExpiry } from "@/lib/request-expiry";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { AppearanceRequest, AttorneyPublicProfile } from "@/lib/types";
import { isAttorneyApproved } from "@/lib/attorney-verification";
import { PendingReviewBanner } from "@/components/attorneys/PendingReviewBanner";
import { InviteColleague } from "@/components/referrals/InviteColleague";

type AttorneyTab = "for_you" | "upcoming" | "completed";

const ATTORNEY_TABS: readonly AttorneyTab[] = ["for_you", "upcoming", "completed"];

function parseAttorneyTab(value: string | null): AttorneyTab {
  return ATTORNEY_TABS.includes(value as AttorneyTab) ? (value as AttorneyTab) : "for_you";
}

function DashboardContent() {
  const { profile } = useAuth();
  const adminMode = isPlatformAdminProfile(profile);
  const [requests, setRequests] = useState<AppearanceRequest[]>([]);
  const [attorneyProfile, setAttorneyProfile] =
    useState<AttorneyPublicProfile | null>(null);
  // ?tab= drives the attorney view so the app's bottom tabs can deep-link.
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const attorneyTab = parseAttorneyTab(searchParams.get("tab"));
  const setAttorneyTab = (tab: AttorneyTab) => {
    const next = new URLSearchParams(searchParams.toString());
    if (tab === "for_you") next.delete("tab");
    else next.set("tab", tab);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };
  const [loadError, setLoadError] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    if (!profile || profile.role !== "attorney") {
      return;
    }

    const db = getFirebaseDb();
    void getDoc(doc(db, "attorneys_public", profile.uid)).then((snap) => {
      if (snap.exists()) {
        setAttorneyProfile({
          uid: snap.id,
          ...snap.data(),
        } as AttorneyPublicProfile);
      }
    });
  }, [profile]);

  useEffect(() => {
    if (!profile) return;

    const db = getFirebaseDb();
    let q;

    if (profile.role === "firm") {
      q = query(
        collection(db, "appearance_requests"),
        where("firmId", "==", profile.uid),
        orderBy("createdAt", "desc")
      );
    } else if (attorneyTab === "for_you") {
      q = query(
        collection(db, "appearance_requests"),
        where("status", "==", "open"),
        orderBy("hearingDate", "asc")
      );
    } else {
      // Upcoming + completed: one attorneyId query; filter by tab client-side.
      q = query(
        collection(db, "appearance_requests"),
        where("attorneyId", "==", profile.uid),
        orderBy("hearingDate", "asc")
      );
    }

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map(
          (d) => ({ id: d.id, ...d.data() }) as AppearanceRequest
        );
        setRequests(items);
        setLoadError(null);
      },
      (error) => {
        console.error("Failed to load appearance requests:", error);
        setRequests([]);
        setLoadError(
          error.code === "permission-denied"
            ? "Missing or insufficient permissions to load requests."
            : error.message
        );
      }
    );

    return unsubscribe;
  }, [profile, attorneyTab]);

  const attorneyApproved =
    adminMode || (attorneyProfile ? isAttorneyApproved(attorneyProfile) : false);

  const visibleRequests = useMemo(() => {
    if (profile?.role !== "attorney") {
      return requests;
    }

    if (!attorneyApproved && attorneyTab === "for_you") {
      return [];
    }

    if (attorneyTab === "for_you") {
      const openLive = requests.filter((r) => !isPastExpiry(r));
      if (adminMode || !attorneyProfile) return openLive;
      return openLive.filter((r) => attorneyMatchesRequest(attorneyProfile, r));
    }

    if (attorneyTab === "upcoming") {
      return requests.filter(
        (r) => r.status === "matched" || r.status === "processing"
      );
    }

    return [...requests]
      .filter((r) => r.status === "completed")
      .reverse();
  }, [profile, attorneyTab, requests, attorneyProfile, adminMode, attorneyApproved]);

  const unmatchedOpenCount = useMemo(() => {
    if (profile?.role !== "attorney" || !attorneyProfile || adminMode) return 0;
    if (!attorneyApproved) return 0;
    return requests.filter(
      (r) => !isPastExpiry(r) && !attorneyMatchesRequest(attorneyProfile, r)
    ).length;
  }, [profile, requests, attorneyProfile, adminMode, attorneyApproved]);

  if (!profile) return null;

  const needsPayouts =
    profile.role === "attorney" &&
    attorneyApproved &&
    !profile.stripeConnectPayoutsEnabled &&
    !adminMode;

  return (
    <div className="space-y-6">
      <PendingReviewBanner />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-navy-900">
              {ROLE_COPY[profile.role].dashboardTitle}
            </h1>
            <RoleBadge role={profile.role} />
            {adminMode && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                Admin
              </span>
            )}
          </div>
          <p className="mt-1 text-navy-600">
            {ROLE_COPY[profile.role].dashboardSubtitle}
          </p>
        </div>
        {profile.role === "firm" && (
          <div className="flex flex-wrap gap-2">
            <Link href="/account">
              <Button variant="outline">Account</Button>
            </Link>
            <Link href="/requests/new">
              <Button>New request</Button>
            </Link>
          </div>
        )}
      </div>

      {adminMode && profile.role === "attorney" && (
        <Card className="border-amber-200 bg-amber-50">
          <p className="font-semibold text-navy-900">Admin override active</p>
          <p className="mt-1 text-sm text-navy-700">
            You see all open jobs statewide and can accept outside your counties
            without payout setup blocking the UI. Stripe Connect is still required
            to charge firms on accept.
          </p>
          <Link href="/admin" className="mt-3 inline-block text-sm font-medium underline">
            Open admin tools
          </Link>
        </Card>
      )}

      {needsPayouts && (
        <Card className="border-navy-100 bg-navy-50/60">
          <p className="font-semibold text-navy-900">
            Payouts connect when you accept your first job
          </p>
          <p className="mt-1 text-sm text-navy-700">
            Browse open appearances now. When you accept one, you&apos;ll connect
            your bank (and SSN/EIN for 1099s) — about 3 minutes — then keep 100%
            of the posted fee.
          </p>
          <Link href="/earnings" className="mt-3 inline-block">
            <Button variant="outline">Set up payouts early</Button>
          </Link>
        </Card>
      )}

      {profile.role === "attorney" && (
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["for_you", "Open for you"],
              ["upcoming", "My upcoming"],
              ["completed", "Completed"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setAttorneyTab(id)}
              className={`min-h-11 rounded-lg border px-4 py-2.5 text-sm font-medium ${
                attorneyTab === id
                  ? "border-navy-800 bg-navy-900 text-white"
                  : "border-navy-200 text-navy-700 hover:border-navy-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {profile.role === "attorney" &&
        attorneyTab === "for_you" &&
        attorneyProfile &&
        !adminMode &&
        unmatchedOpenCount > 0 && (
          <p className="text-sm text-navy-500">
            Showing jobs in your coverage counties. {unmatchedOpenCount} other
            open request{unmatchedOpenCount === 1 ? "" : "s"} outside your
            counties are hidden.{" "}
            <Link href="/profile" className="font-medium underline">
              Edit counties
            </Link>
          </p>
        )}

      {loadError && (
        <Card>
          <p className="text-sm text-red-600">{loadError}</p>
        </Card>
      )}

      {!loadError && visibleRequests.length === 0 ? (
        <Card>
          <p className="text-navy-600">
            {profile.role === "firm"
              ? "No requests yet. Submit your first appearance request."
              : attorneyTab === "for_you"
                ? "No open requests in your coverage counties right now."
                : attorneyTab === "upcoming"
                  ? "No upcoming assignments yet."
                  : "No completed appearances yet."}
          </p>
          {profile.role === "firm" && (
            <Link href="/requests/new" className="mt-4 inline-block">
              <Button>Submit a request</Button>
            </Link>
          )}
          {profile.role === "attorney" && attorneyTab === "for_you" && (
            <Link href="/profile" className="mt-4 inline-block">
              <Button variant="outline">Update coverage counties</Button>
            </Link>
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          {visibleRequests.map((request) => (
            <Link key={request.id} href={`/requests/${request.id}`} className="block min-w-0">
              <Card className="transition hover:border-navy-300">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 break-words">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="min-w-0 font-semibold text-navy-900">
                        {request.county} — {request.court}
                      </h2>
                      <StatusBadge status={request.status} />
                      {profile.role === "firm" && (
                        <MatchScoreBadge request={request} />
                      )}
                      {profile.role === "attorney" && (
                        <AttorneyOfferBadge request={request} />
                      )}
                    </div>
                    <p className="mt-1 text-sm text-navy-600">
                      {request.hearingType} ·{" "}
                      {formatDate(request.hearingDate.toDate())}
                      {request.isRemote ? " · Remote" : ""}
                    </p>
                    {request.caseName && (
                      <p className="mt-1 text-sm text-navy-500">
                        {request.caseName}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    {profile.role === "attorney" ? (
                      <>
                        <p className="font-semibold text-navy-900">
                          {formatCurrency(request.budgetCents)}
                        </p>
                        <p className="text-xs text-navy-500">your payout</p>
                        {request.attorneyId === profile.uid &&
                          request.status === "matched" &&
                          request.hearingDate.toMillis() <= now && (
                            <p className="mt-1 text-xs font-medium text-amber-700">
                              Submit report to get paid
                            </p>
                          )}
                      </>
                    ) : (
                      <>
                        <p className="font-semibold text-navy-900">
                          {formatCurrency(request.totalCents)}
                        </p>
                        <p className="text-xs text-navy-500">incl. matched booking fee</p>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {!adminMode && <InviteColleague placement="dashboard" />}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <RequireAuth>
      <RequireOnboarding>
        <Header />
        <main className="mx-auto max-w-4xl px-4 py-10">
          <Suspense fallback={null}>
            <DashboardContent />
          </Suspense>
        </main>
        <Footer />
      </RequireOnboarding>
    </RequireAuth>
  );
}
