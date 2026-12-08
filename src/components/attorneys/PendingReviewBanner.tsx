"use client";

import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { getFirebaseDb } from "@/lib/firebase/client";
import {
  normalizeVerificationStatus,
  type AttorneyVerificationStatus,
} from "@/lib/attorney-verification";

/**
 * Shown to appearance attorneys who are not yet approved.
 */
export function PendingReviewBanner() {
  const { user, profile } = useAuth();
  const [status, setStatus] = useState<AttorneyVerificationStatus | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);

  useEffect(() => {
    if (!user || profile?.role !== "attorney") {
      setStatus(null);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const snap = await getDoc(
          doc(getFirebaseDb(), "attorneys_public", user.uid)
        );
        if (cancelled) return;
        if (!snap.exists()) {
          setStatus("pending");
          return;
        }
        const data = snap.data();
        setStatus(normalizeVerificationStatus(data));
        setRejectionReason(
          typeof data.rejectionReason === "string" ? data.rejectionReason : null
        );
      } catch {
        if (!cancelled) setStatus("pending");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, profile?.role]);

  if (profile?.role !== "attorney" || !status || status === "approved") {
    return null;
  }

  if (status === "rejected") {
    return (
      <Card className="border-red-200 bg-red-50">
        <h2 className="text-lg font-semibold text-red-900">
          Account not approved
        </h2>
        <p className="mt-2 text-sm text-red-800">
          We could not approve your appearance attorney account after reviewing
          your State Bar record.
          {rejectionReason ? ` Reason: ${rejectionReason}` : ""}
        </p>
        <p className="mt-2 text-sm text-red-800">
          You cannot see or accept jobs, and payouts stay locked. Contact
          support if you believe this is an error.
        </p>
      </Card>
    );
  }

  return (
    <Card className="border-amber-200 bg-amber-50">
      <h2 className="text-lg font-semibold text-amber-950">
        Your account is under review
      </h2>
      <p className="mt-2 text-sm text-amber-900">
        Our team is checking your bar number against the State Bar of Nevada
        directory, usually within one business day. Until you are approved,
        you cannot see or accept
        appearance requests, and Stripe payout onboarding stays locked.
      </p>
    </Card>
  );
}

/** Hook for gating attorney job UI client-side (server still enforces). */
export function useAttorneyVerificationStatus(): {
  loading: boolean;
  status: AttorneyVerificationStatus | null;
  approved: boolean;
} {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<AttorneyVerificationStatus | null>(null);

  useEffect(() => {
    if (!user || profile?.role !== "attorney") {
      setStatus(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const snap = await getDoc(
          doc(getFirebaseDb(), "attorneys_public", user.uid)
        );
        if (cancelled) return;
        setStatus(
          snap.exists()
            ? normalizeVerificationStatus(snap.data())
            : "pending"
        );
      } catch {
        if (!cancelled) setStatus("pending");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, profile?.role]);

  return {
    loading,
    status,
    approved: status === "approved",
  };
}
