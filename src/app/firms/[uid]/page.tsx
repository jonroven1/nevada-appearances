"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { RequireAuth, RequireOnboarding } from "@/components/auth/RequireAuth";
import { Card } from "@/components/ui/Card";
import { RatingSummary } from "@/components/reviews/StarRating";
import { ReviewList } from "@/components/reviews/ReviewList";
import { getFirebaseDb } from "@/lib/firebase/client";
import { formatFullName, normalizeWebsiteUrl } from "@/lib/utils";
import type { AppearanceReview, FirmPublicProfile } from "@/lib/types";

function FirmPublicPage() {
  const params = useParams();
  const uid = params.uid as string;
  const [firm, setFirm] = useState<FirmPublicProfile | null>(null);
  const [reviews, setReviews] = useState<AppearanceReview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const db = getFirebaseDb();
    let cancelled = false;

    const load = async () => {
      const snap = await getDoc(doc(db, "firms_public", uid));
      if (cancelled) return;
      if (snap.exists()) {
        setFirm({ uid: snap.id, ...snap.data() } as FirmPublicProfile);
      } else {
        setFirm(null);
      }
      setLoading(false);
    };

    void load();

    const q = query(
      collection(db, "reviews"),
      where("revieweeId", "==", uid),
      orderBy("createdAt", "desc"),
      limit(50)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setReviews(
        snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as AppearanceReview)
      );
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [uid]);

  if (loading) {
    return <div className="text-navy-600">Loading...</div>;
  }

  if (!firm) {
    return (
      <Card>
        <p className="text-navy-600">
          Hiring firm profile not found. Ratings appear here after the firm completes
          onboarding and appearances.
        </p>
        <Link href="/dashboard" className="mt-3 inline-block text-sm text-navy-800 underline">
          Back to dashboard
        </Link>
      </Card>
    );
  }

  const contactName =
    formatFullName(firm.firstName, firm.lastName) || firm.displayName || "";
  const website = firm.website ? normalizeWebsiteUrl(firm.website) : "";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium uppercase tracking-wide text-navy-500">
          Hiring firm / attorney
        </p>
        <h1 className="mt-1 text-2xl font-bold text-navy-900">{firm.firmName}</h1>
        {contactName && (
          <p className="mt-1 text-navy-600">{contactName}</p>
        )}
        <div className="mt-2">
          <RatingSummary rating={firm.rating} ratingCount={firm.ratingCount} />
        </div>
        <p className="mt-2 text-sm text-navy-600">
          {firm.completedAppearances} completed appearance
          {firm.completedAppearances === 1 ? "" : "s"}
          {firm.city ? ` · ${firm.city}` : ""}
        </p>
      </div>

      <Card className="space-y-3">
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
        {!website && (
          <p className="text-sm text-navy-500">No public website listed.</p>
        )}
      </Card>

      <Card>
        <h2 className="text-lg font-semibold text-navy-900">Reviews</h2>
        <div className="mt-4">
          <ReviewList reviews={reviews} />
        </div>
      </Card>
    </div>
  );
}

export default function FirmPage() {
  return (
    <RequireAuth>
      <RequireOnboarding>
        <Header />
        <main className="mx-auto max-w-3xl px-4 py-10">
          <FirmPublicPage />
        </main>
        <Footer />
      </RequireOnboarding>
    </RequireAuth>
  );
}
