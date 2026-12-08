"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { RequireAuth, RequireOnboarding } from "@/components/auth/RequireAuth";
import { Card } from "@/components/ui/Card";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { RatingSummary } from "@/components/reviews/StarRating";
import { useAuth } from "@/contexts/AuthContext";
import { isPlatformAdminProfile } from "@/lib/admin-client";
import {
  formatCurrency,
  formatDate,
  formatUsPhoneDisplay,
  normalizeWebsiteUrl,
} from "@/lib/utils";

type AdminAttorneyDetail = {
  uid: string;
  name: string;
  email: string;
  role: "attorney" | "firm" | null;
  firstName: string;
  lastName: string;
  phone: string;
  barNumber: string;
  website: string;
  counties: string[];
  remoteCounties: string[];
  practiceAreas: string[];
  courts: string[];
  appearanceFee: number | null;
  bio: string;
  rating: number;
  ratingCount: number;
  completedAppearances: number;
  verificationStatus: string;
  barStatusAtCheck: string | null;
  barRecordPdfPath: string | null;
  rejectionReason: string | null;
  onboardingComplete: boolean;
  isAdmin: boolean;
  hasPublicProfile: boolean;
  createdAt: string | null;
};

function AttorneyProfileContent() {
  const searchParams = useSearchParams();
  const uid = searchParams.get("uid")?.trim() || "";
  const { profile, getIdToken } = useAuth();
  const [attorney, setAttorney] = useState<AdminAttorneyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!uid || !isPlatformAdminProfile(profile)) return;

    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/admin/attorneys/${uid}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as AdminAttorneyDetail & {
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Failed to load attorney.");
      setAttorney(data);
    } catch (err) {
      setAttorney(null);
      setError(err instanceof Error ? err.message : "Failed to load attorney.");
    } finally {
      setLoading(false);
    }
  }, [uid, profile, getIdToken]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!isPlatformAdminProfile(profile)) {
    return (
      <Card>
        <h1 className="text-xl font-bold text-navy-900">Admin</h1>
        <p className="mt-2 text-sm text-navy-600">
          This page is for platform administrators only.
        </p>
        <Link href="/dashboard" className="mt-4 inline-block text-sm underline">
          Back to dashboard
        </Link>
      </Card>
    );
  }

  if (!uid) {
    return (
      <Card>
        <h1 className="text-xl font-bold text-navy-900">Attorney profile</h1>
        <p className="mt-2 text-sm text-navy-600">
          No attorney selected. Open a profile from the admin signup list.
        </p>
        <Link href="/admin" className="mt-4 inline-block text-sm underline">
          Back to admin
        </Link>
      </Card>
    );
  }

  if (loading) {
    return <p className="text-sm text-navy-500">Loading attorney…</p>;
  }

  if (error || !attorney) {
    return (
      <Card>
        <h1 className="text-xl font-bold text-navy-900">Attorney profile</h1>
        <p className="mt-2 text-sm text-red-600">
          {error || "Attorney not found."}
        </p>
        <Link href="/admin" className="mt-4 inline-block text-sm underline">
          Back to admin
        </Link>
      </Card>
    );
  }

  const website = attorney.website
    ? normalizeWebsiteUrl(attorney.website)
    : "";

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin"
          className="text-sm text-navy-600 underline hover:text-navy-900"
        >
          ← Admin
        </Link>
        <p className="mt-3 text-sm font-medium uppercase tracking-wide text-amber-700">
          Platform admin
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-navy-900">{attorney.name}</h1>
          {attorney.role && <RoleBadge role={attorney.role} />}
          {attorney.isAdmin && (
            <span className="text-xs font-semibold uppercase tracking-wide text-amber-700">
              Admin
            </span>
          )}
        </div>
        <p className="mt-2 text-sm text-navy-600">
          {attorney.email || "No email"}
        </p>
        <div className="mt-2">
          <RatingSummary
            rating={attorney.rating}
            ratingCount={attorney.ratingCount}
          />
        </div>
      </div>

      <Card className="space-y-3">
        <h2 className="font-semibold text-navy-900">Account</h2>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-navy-500">UID</dt>
            <dd className="break-all font-mono text-xs text-navy-900">
              {attorney.uid}
            </dd>
          </div>
          <div>
            <dt className="text-navy-500">Onboarding</dt>
            <dd className="text-navy-900">
              {attorney.onboardingComplete ? "Complete" : "Incomplete"}
            </dd>
          </div>
          <div>
            <dt className="text-navy-500">Signed up</dt>
            <dd className="text-navy-900">
              {attorney.createdAt
                ? formatDate(new Date(attorney.createdAt))
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-navy-500">Phone</dt>
            <dd className="text-navy-900">
              {attorney.phone ? formatUsPhoneDisplay(attorney.phone) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-navy-500">Verification</dt>
            <dd className="capitalize text-navy-900">
              {attorney.verificationStatus}
              {attorney.barStatusAtCheck
                ? ` · Bar: ${attorney.barStatusAtCheck}`
                : ""}
            </dd>
          </div>
          <div>
            <dt className="text-navy-500">Completed appearances</dt>
            <dd className="text-navy-900">{attorney.completedAppearances}</dd>
          </div>
        </dl>
        {attorney.rejectionReason && (
          <p className="text-sm text-red-700">
            Rejection reason: {attorney.rejectionReason}
          </p>
        )}
        {!attorney.hasPublicProfile && (
          <p className="text-sm text-amber-800">
            No public attorney profile document yet.
          </p>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold text-navy-900">Public profile</h2>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-navy-500">Bar number</dt>
            <dd className="text-navy-900">{attorney.barNumber || "—"}</dd>
          </div>
          <div>
            <dt className="text-navy-500">Appearance fee</dt>
            <dd className="text-navy-900">
              {attorney.appearanceFee != null
                ? formatCurrency(attorney.appearanceFee)
                : "—"}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-navy-500">Practice areas</dt>
            <dd className="text-navy-900">
              {attorney.practiceAreas.length
                ? attorney.practiceAreas.join(", ")
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-navy-500">In-person counties</dt>
            <dd className="text-navy-900">
              {attorney.counties.length ? attorney.counties.join(", ") : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-navy-500">Remote counties</dt>
            <dd className="text-navy-900">
              {attorney.remoteCounties.length
                ? attorney.remoteCounties.join(", ")
                : "—"}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-navy-500">Courts</dt>
            <dd className="text-navy-900">
              {attorney.courts.length ? attorney.courts.join(", ") : "—"}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-navy-500">Website</dt>
            <dd className="text-navy-900">
              {website ? (
                <a
                  href={website}
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  {website}
                </a>
              ) : (
                "—"
              )}
            </dd>
          </div>
          {attorney.bio && (
            <div className="sm:col-span-2">
              <dt className="text-navy-500">Bio</dt>
              <dd className="whitespace-pre-wrap text-navy-900">
                {attorney.bio}
              </dd>
            </div>
          )}
        </dl>
        <Link
          href={`/attorneys/${attorney.uid}`}
          className="inline-block text-sm underline"
        >
          View public profile
        </Link>
      </Card>
    </div>
  );
}

export default function AdminAttorneyProfilePage() {
  return (
    <RequireAuth>
      <RequireOnboarding>
        <Header />
        <main className="mx-auto max-w-3xl px-4 py-10">
          <Suspense
            fallback={<p className="text-sm text-navy-500">Loading…</p>}
          >
            <AttorneyProfileContent />
          </Suspense>
        </main>
        <Footer />
      </RequireOnboarding>
    </RequireAuth>
  );
}
