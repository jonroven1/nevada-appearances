"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { RequireAuth, RequireOnboarding } from "@/components/auth/RequireAuth";
import { Card } from "@/components/ui/Card";
import { getFirebaseDb } from "@/lib/firebase/client";
import { formatCurrency, formatFullName, normalizeWebsiteUrl } from "@/lib/utils";
import type { AttorneyPublicProfile } from "@/lib/types";

function AttorneyPublicPage() {
  const params = useParams();
  const uid = params.uid as string;
  const [attorney, setAttorney] = useState<AttorneyPublicProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const db = getFirebaseDb();
    let cancelled = false;

    const load = async () => {
      const snap = await getDoc(doc(db, "attorneys_public", uid));
      if (cancelled) return;
      if (snap.exists()) {
        setAttorney({ uid: snap.id, ...snap.data() } as AttorneyPublicProfile);
      } else {
        setAttorney(null);
      }
      setLoading(false);
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [uid]);

  if (loading) {
    return <div className="text-navy-600">Loading...</div>;
  }

  if (!attorney) {
    return (
      <Card>
        <p className="text-navy-600">Appearance attorney not found.</p>
        <Link href="/dashboard" className="mt-3 inline-block text-sm text-navy-800 underline">
          Back to dashboard
        </Link>
      </Card>
    );
  }

  const name =
    formatFullName(attorney.firstName, attorney.lastName) ||
    attorney.displayName ||
    "Appearance attorney";
  const website = attorney.website ? normalizeWebsiteUrl(attorney.website) : "";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium uppercase tracking-wide text-navy-500">
          Appearance attorney
        </p>
        <h1 className="mt-1 text-2xl font-bold text-navy-900">{name}</h1>
        <p className="mt-2 text-sm text-navy-600">
          {attorney.completedAppearances} completed appearance
          {attorney.completedAppearances === 1 ? "" : "s"}
        </p>
      </div>

      <Card className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase text-navy-500">Bar number</p>
            <p className="text-navy-900">{attorney.barNumber}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase text-navy-500">Typical fee</p>
            <p className="text-navy-900">{formatCurrency(attorney.appearanceFee)}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase text-navy-500">Practice areas</p>
            <p className="text-navy-900">
              {attorney.practiceAreas?.length ? attorney.practiceAreas.join(", ") : "—"}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase text-navy-500">Counties</p>
            <p className="text-navy-900">
              {attorney.counties?.length ? attorney.counties.join(", ") : "—"}
            </p>
          </div>
        </div>
        {attorney.bio && (
          <div>
            <p className="text-xs font-medium uppercase text-navy-500">About</p>
            <p className="mt-1 whitespace-pre-wrap text-navy-800">{attorney.bio}</p>
          </div>
        )}
        {website && (
          <a
            href={website}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            Website
          </a>
        )}
      </Card>
    </div>
  );
}

export default function AttorneyPage() {
  return (
    <RequireAuth>
      <RequireOnboarding>
        <Header />
        <main className="mx-auto max-w-3xl px-4 py-10">
          <AttorneyPublicPage />
        </main>
        <Footer />
      </RequireOnboarding>
    </RequireAuth>
  );
}
