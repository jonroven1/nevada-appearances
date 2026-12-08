"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { RequireAuth, RequireOnboarding } from "@/components/auth/RequireAuth";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { AttachmentList } from "@/components/requests/AttachmentList";
import { PriceBoostBanner } from "@/components/requests/PriceBoostBanner";
import { ReviewForm } from "@/components/reviews/ReviewForm";
import { ReviewList } from "@/components/reviews/ReviewList";
import { ConnectPayoutsEmbedded } from "@/components/stripe/ConnectPayoutsEmbedded";
import { PaymentMethodSetup } from "@/components/stripe/PaymentMethodSetup";
import {
  AppearanceReportForm,
  type AppearanceReportSubmission,
} from "@/components/requests/AppearanceReportForm";
import { AppearanceReportView } from "@/components/requests/AppearanceReportView";
import {
  CancelMatchedSheet,
  type CancelQuoteResponse,
} from "@/components/requests/CancelMatchedSheet";
import { FirmPayoutActions } from "@/components/requests/FirmPayoutActions";
import { PayoutStatusPanel } from "@/components/requests/PayoutStatusPanel";
import {
  disputeFlagError,
  effectivePayoutStatus,
  reportSubmissionError,
  type DisputeType,
} from "@/lib/payout-gating";
import { uploadReportAttachments } from "@/lib/uploads";
import { useAuth } from "@/contexts/AuthContext";
import { captureAnalyticsEvent } from "@/lib/analytics";
import { getFirebaseDb } from "@/lib/firebase/client";
import { APPEARANCE_TYPES } from "@/lib/constants";
import { PRICING_TIER_LABELS } from "@/lib/pricing";
import { cancellationTierLabel } from "@/lib/cancellation-policy";
import { isPastExpiry } from "@/lib/request-expiry";
import { reviewDocId } from "@/lib/reviews";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { AppearanceRequest, AppearanceReview } from "@/lib/types";
import {
  PendingReviewBanner,
  useAttorneyVerificationStatus,
} from "@/components/attorneys/PendingReviewBanner";

function RequestDetail() {
  const params = useParams();
  const id = params.id as string;
  const { profile, getIdToken } = useAuth();
  const { approved: attorneyApproved } = useAttorneyVerificationStatus();
  const [request, setRequest] = useState<AppearanceRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelSheetOpen, setCancelSheetOpen] = useState(false);
  const [cancelQuote, setCancelQuote] = useState<CancelQuoteResponse | null>(null);
  const [cancelQuoteLoading, setCancelQuoteLoading] = useState(false);
  const [cancelSheetError, setCancelSheetError] = useState<string | null>(null);
  const [cancelSheetNotice, setCancelSheetNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<AppearanceReview[]>([]);
  const [myReviewExists, setMyReviewExists] = useState(false);
  const [showPayoutSetup, setShowPayoutSetup] = useState(false);
  const [payoutMessage, setPayoutMessage] = useState<string | null>(null);
  const [payoutsSetupNeeded, setPayoutsSetupNeeded] = useState(false);
  const [charging, setCharging] = useState(false);
  const expireAttemptedForId = useRef<string | null>(null);
  const viewedRequestId = useRef<string | null>(null);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    const db = getFirebaseDb();
    const unsubscribe = onSnapshot(doc(db, "appearance_requests", id), (snapshot) => {
      if (snapshot.exists()) {
        setRequest({ id: snapshot.id, ...snapshot.data() } as AppearanceRequest);
      } else {
        setRequest(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, [id]);

  useEffect(() => {
    if (!request || !profile?.uid) return;
    if (viewedRequestId.current === id) return;
    viewedRequestId.current = id;
    captureAnalyticsEvent("request_viewed", {
      request_id: id,
      role: profile.role,
      status: request.status,
      county: request.county,
    });
  }, [request, profile?.uid, profile?.role, id]);

  useEffect(() => {
    const db = getFirebaseDb();
    const q = query(collection(db, "reviews"), where("requestId", "==", id));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }) as AppearanceReview)
        // Attorney reviews are disabled — only show firm ratings.
        .filter((r) => r.revieweeRole === "firm");
      setReviews(items);
      if (profile?.uid) {
        setMyReviewExists(
          snapshot.docs.some((d) => d.id === reviewDocId(id, profile.uid))
        );
      }
    });
    return unsubscribe;
  }, [id, profile?.uid]);

  // Lazy-expire when viewing an open request past its deadline.
  useEffect(() => {
    if (!request || !isPastExpiry(request)) return;
    if (expireAttemptedForId.current === id) return;
    expireAttemptedForId.current = id;

    let cancelled = false;
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token || cancelled) return;
        const res = await fetch(`/api/requests/${id}/expire`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.status === "expired" && !cancelled) {
          captureAnalyticsEvent("request_expired", { request_id: id });
        }
      } catch {
        // Non-blocking; accept/boost/cron still enforce expiry.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [request, id, getIdToken]);

  const acceptRequest = async () => {
    setAccepting(true);
    setError(null);
    setPayoutMessage(null);

    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not authenticated.");

      const res = await fetch(`/api/requests/${id}/accept`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to accept request.");
      }

      if (data.code === "FIRM_PAYMENT_REQUIRED") {
        setPayoutMessage(
          data.message ??
            "You're locked on this job. The firm must complete payment — we'll notify them. You weren't charged."
        );
      }
      if (data.payoutsSetupNeeded) {
        setPayoutsSetupNeeded(true);
        setShowPayoutSetup(true);
        if (data.code !== "FIRM_PAYMENT_REQUIRED") {
          setPayoutMessage("You're matched. Finish payout setup below to get paid.");
        }
      } else if (data.code !== "FIRM_PAYMENT_REQUIRED") {
        setShowPayoutSetup(false);
      }

      captureAnalyticsEvent("request_accepted", {
        request_id: id,
        payment_status: data.status,
        total_cents: request?.totalCents,
        value:
          typeof request?.totalCents === "number"
            ? request.totalCents / 100
            : undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to accept request.");
    } finally {
      setAccepting(false);
    }
  };

  const handleAccept = async () => {
    await acceptRequest();
  };

  const refreshPayoutStatus = async () => {
    setPayoutMessage("Checking payouts setup…");
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not authenticated.");
      const res = await fetch("/api/stripe/connect/status", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load payout status.");
      }
      if (data.payoutsEnabled) {
        setPayoutsSetupNeeded(false);
        setShowPayoutSetup(false);
        setPayoutMessage(
          "Payouts ready. Your fee releases after you submit the appearance report."
        );
        return;
      }
      setPayoutMessage(
        data.needsTaxInfo
          ? "Bank connected. Finish tax details below to get paid."
          : "Finish bank and tax details below to get paid."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to check payout status."
      );
    }
  };

  const completeFirmPayment = async () => {
    setCharging(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not authenticated.");
      const res = await fetch(`/api/requests/${id}/charge`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to complete payment.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to complete payment."
      );
    } finally {
      setCharging(false);
    }
  };

  const handleCancel = async () => {
    if (
      !window.confirm(
        "Cancel this request? Attorneys will no longer be able to accept it. You will not be charged."
      )
    ) {
      return;
    }

    setCancelling(true);
    setError(null);

    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not authenticated.");

      const res = await fetch(`/api/requests/${id}/cancel`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to cancel request.");
      }

      captureAnalyticsEvent("request_cancelled", {
        request_id: id,
        status: data.status,
        refunded: Boolean(data.refunded),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel request.");
    } finally {
      setCancelling(false);
    }
  };

  const openCancelMatchedSheet = async () => {
    setCancelSheetOpen(true);
    setCancelSheetError(null);
    setCancelSheetNotice(null);
    setCancelQuote(null);
    setCancelQuoteLoading(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not authenticated.");
      const res = await fetch(`/api/requests/${id}/cancel`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.quote) {
        throw new Error(data.error ?? "Couldn't load the cancellation terms.");
      }
      setCancelQuote(data as CancelQuoteResponse);
    } catch (err) {
      setCancelSheetError(
        err instanceof Error ? err.message : "Couldn't load the cancellation terms."
      );
    } finally {
      setCancelQuoteLoading(false);
    }
  };

  const confirmCancelMatched = async () => {
    if (!cancelQuote) return;
    setCancelling(true);
    setCancelSheetError(null);
    setCancelSheetNotice(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not authenticated.");
      const res = await fetch(`/api/requests/${id}/cancel`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ expectedTier: cancelQuote.quote.tier }),
      });
      const data = await res.json();
      if (res.status === 409 && data.code === "tier_changed" && data.quote) {
        setCancelQuote({ ...cancelQuote, quote: data.quote, tierLabel: data.tierLabel });
        setCancelSheetNotice(data.error);
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "Failed to cancel request.");

      captureAnalyticsEvent("request_cancelled", {
        request_id: id,
        status: data.status,
        refunded: Boolean(data.refunded),
        cancellation_tier: data.tier,
        attorney_share_cents: data.attorneyShareCents,
        refund_cents: data.refundAmountCents,
      });
      setCancelSheetOpen(false);
    } catch (err) {
      setCancelSheetError(err instanceof Error ? err.message : "Failed to cancel request.");
    } finally {
      setCancelling(false);
    }
  };

  const postJson = async (path: string, body: unknown) => {
    const token = await getIdToken();
    if (!token) throw new Error("Not authenticated.");
    const res = await fetch(path, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Request failed.");
    return data;
  };

  const handleSubmitReport = async (report: AppearanceReportSubmission) => {
    if (!profile?.uid) throw new Error("Not authenticated.");
    const attachments = await uploadReportAttachments(id, profile.uid, report.files);
    await postJson(`/api/requests/${id}/report`, {
      appeared: report.appeared,
      outcome: report.outcome,
      nextHearingDate: report.nextHearingDate || null,
      noNextHearing: report.noNextHearing,
      notes: report.notes,
      attachments,
    });
    captureAnalyticsEvent("appearance_report_submitted", { request_id: id });
  };

  const handleApprovePayout = async () => {
    await postJson(`/api/requests/${id}/approve-payout`, {});
    captureAnalyticsEvent("appearance_payout_approved", { request_id: id });
  };

  const handleFlagDispute = async (type: DisputeType, reason: string) => {
    await postJson(`/api/requests/${id}/dispute`, { type, reason });
    captureAnalyticsEvent("appearance_dispute_flagged", { request_id: id, type });
  };

  if (loading) {
    return <div className="text-navy-600">Loading...</div>;
  }

  if (!request) {
    return (
      <Card>
        <p className="text-navy-600">Request not found.</p>
      </Card>
    );
  }

  const pastExpiry = isPastExpiry(request);
  const canAccept =
    profile?.role === "attorney" &&
    attorneyApproved &&
    request.status === "open" &&
    !pastExpiry &&
    request.firmId !== profile.uid;

  const isFirmOwner = profile?.role === "firm" && request.firmId === profile.uid;
  const hearingNotStarted = request.hearingDate.toDate().getTime() > now;
  const canCancelOpen = isFirmOwner && request.status === "open" && !pastExpiry;
  const canCancelMatched =
    isFirmOwner && request.status === "matched" && hearingNotStarted;
  const isMatchedAttorney =
    profile?.role === "attorney" && request.attorneyId === profile.uid;
  const firmNeedsToPay =
    isFirmOwner &&
    request.status === "processing" &&
    (Boolean(request.awaitingFirmPayment) || !profile?.hasPaymentMethod);
  const appearanceData = request as unknown as Record<string, unknown>;
  const payoutStatus = effectivePayoutStatus(appearanceData);
  const showPayoutPanel =
    (isFirmOwner || isMatchedAttorney) &&
    (request.status === "matched" ||
      request.status === "completed" ||
      payoutStatus === "refunded");
  const canSubmitReport =
    isMatchedAttorney &&
    !reportSubmissionError({ appearance: appearanceData, uid: profile?.uid ?? "", now });
  const reportWaitingOnHearing =
    isMatchedAttorney && request.status === "matched" && hearingNotStarted;
  const canFirmFlag =
    isFirmOwner &&
    !disputeFlagError({
      appearance: appearanceData,
      actor: "firm",
      uid: profile?.uid ?? "",
      now,
    });
  const canFirmApprove = isFirmOwner && payoutStatus === "report_submitted";
  const eligibleAtLabel = request.payoutEligibleAt
    ? formatDate(request.payoutEligibleAt.toDate())
    : undefined;
  const report = request.appearanceReport;
  // Firms no longer rate attorneys; only matched attorneys can review the firm.
  const canReview =
    isMatchedAttorney && request.status === "completed" && !myReviewExists;

  const revieweeLabel = request.firmName || "the hiring firm";

  const isDeposition =
    request.hearingType === "Deposition" || request.appearanceType === "deposition";
  const legacyAppearanceLabels: Record<string, string> = {
    routine: "Hearing",
    law_motion: "Hearing",
    trial: "Hearing",
    special_limited: "Hearing",
  };
  const appearanceLabel =
    APPEARANCE_TYPES.find((type) => type.value === request.appearanceType)?.label ??
    legacyAppearanceLabels[request.appearanceType] ??
    request.appearanceType.replaceAll("_", " ");

  return (
    <div className="space-y-6">
      <PendingReviewBanner />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 break-words">
          <h1 className="text-2xl font-bold text-navy-900">
            {request.county} — {request.court}
          </h1>
          <p className="mt-1 text-navy-600">
            {isMatchedAttorney || request.status === "open" ? (
              <Link
                href={`/firms/${request.firmId}`}
                className="font-medium text-navy-800 underline-offset-2 hover:underline"
              >
                {request.firmName}
              </Link>
            ) : (
              request.firmName
            )}
          </p>
        </div>
        <StatusBadge status={request.status} />
      </div>

      <Card className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase text-navy-500">
              {isDeposition ? "Deposition" : "Hearing"}
            </p>
            <p className="text-navy-900">{formatDate(request.hearingDate.toDate())}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase text-navy-500">Type</p>
            <p className="text-navy-900">
              {request.hearingType} · {appearanceLabel}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase text-navy-500">Case type</p>
            <p className="text-navy-900">{request.caseType ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase text-navy-500">Appearance</p>
            <p className="text-navy-900">
              {request.isRemote ? "Remote" : "In person"}
            </p>
          </div>
          {request.depositionHours && (
            <div>
              <p className="text-xs font-medium uppercase text-navy-500">Duration</p>
              <p className="text-navy-900">
                {request.depositionHours} hour{request.depositionHours === 1 ? "" : "s"}
              </p>
            </div>
          )}
          {request.address && (
            <div className="sm:col-span-2">
              <p className="text-xs font-medium uppercase text-navy-500">Address</p>
              <p className="text-navy-900">{request.address}</p>
            </div>
          )}
          {request.department && (
            <div>
              <p className="text-xs font-medium uppercase text-navy-500">
                {isDeposition ? "Suite / room" : "Department"}
              </p>
              <p className="text-navy-900">{request.department}</p>
            </div>
          )}
          <div>
            <p className="text-xs font-medium uppercase text-navy-500">Offer</p>
            {profile?.role === "attorney" ? (
              <p className="text-navy-900">
                Your payout:{" "}
                <span className="font-semibold">
                  {formatCurrency(request.budgetCents)}
                </span>
                <span className="mt-0.5 block text-sm text-navy-500">
                  Firm pays {formatCurrency(request.totalCents)} total (platform
                  fee
                  {(request.cardProcessingFeeCents ?? 0) > 0
                    ? " + card processing"
                    : ""}
                  )
                </span>
              </p>
            ) : (
              <p className="text-navy-900">
                {request.pricingTier
                  ? PRICING_TIER_LABELS[request.pricingTier].title
                  : "—"}{" "}
                · {formatCurrency(request.budgetCents)} appearance
                {" + "}
                {formatCurrency(request.platformFeeCents)} platform
                {(request.cardProcessingFeeCents ?? 0) > 0
                  ? ` + ${formatCurrency(request.cardProcessingFeeCents ?? 0)} card processing`
                  : ""}
                {" = "}
                {formatCurrency(request.totalCents)}
              </p>
            )}
          </div>
        </div>

        {(request.caseNumber || request.caseName) && (
          <div>
            <p className="text-xs font-medium uppercase text-navy-500">Case</p>
            <p className="text-navy-900">
              {[request.caseNumber, request.caseName].filter(Boolean).join(" — ")}
            </p>
          </div>
        )}

        {request.notes && (
          <div>
            <p className="text-xs font-medium uppercase text-navy-500">Instructions</p>
            <p className="whitespace-pre-wrap text-navy-800">{request.notes}</p>
          </div>
        )}

        <AttachmentList attachments={request.attachments ?? []} />

        {isFirmOwner && request.status === "open" && (
          <PriceBoostBanner request={request} />
        )}

        {request.attorneyName && request.status === "processing" && (
          <div className="rounded-lg bg-amber-50 p-4">
            <p className="font-medium text-amber-800">
              {firmNeedsToPay
                ? `${request.attorneyName} accepted — complete payment`
                : isMatchedAttorney
                  ? "You're locked on this job"
                  : `Payment processing for ${request.attorneyName}`}
            </p>
            <p className="mt-1 text-sm text-amber-700">
              {firmNeedsToPay
                ? "You're only charged when you complete payment below. The attorney is held for this job. If a prior charge was declined, update your card first."
                : isMatchedAttorney
                  ? payoutMessage ||
                    (request.awaitingFirmPayment
                      ? "Waiting on the hiring firm to complete payment. You weren't charged — they pay the appearance fee."
                      : "The hiring firm's card is being charged. This usually completes within a few seconds.")
                  : "The firm's card is being charged. This usually completes within a few seconds."}
            </p>
          </div>
        )}

        {firmNeedsToPay && (
          <div className="space-y-4 rounded-lg border border-navy-100 bg-navy-50/50 p-4">
            <p className="font-medium text-navy-900">Complete payment to match</p>
            <p className="text-sm text-navy-600">
              Total if matched: {formatCurrency(request.totalCents)}. Charged
              only when you confirm below.
              {profile?.hasPaymentMethod
                ? " If a charge was declined, update your card first, then pay again."
                : null}
            </p>
            {!profile?.hasPaymentMethod ? (
              <PaymentMethodSetup
                autoLoad
                billingZip={profile?.zip}
                returnPath={`/requests/${id}`}
                onComplete={() => void completeFirmPayment()}
              />
            ) : (
              <div className="space-y-4">
                <Button onClick={() => void completeFirmPayment()} disabled={charging}>
                  {charging ? "Charging…" : "Pay and confirm match"}
                </Button>
                <div>
                  <p className="mb-2 text-sm font-medium text-navy-800">
                    Update card
                  </p>
                  <PaymentMethodSetup
                    billingZip={profile?.zip}
                    returnPath={`/requests/${id}`}
                    onComplete={() => void completeFirmPayment()}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {request.attorneyName &&
          (request.status === "matched" || request.status === "completed") && (
            <div className="rounded-lg bg-green-50 p-4">
              <p className="font-medium text-green-800">
                {request.status === "completed" ? "Completed with" : "Matched with"}{" "}
                {request.attorneyId ? (
                  <Link
                    href={`/attorneys/${request.attorneyId}`}
                    className="underline-offset-2 hover:underline"
                  >
                    {request.attorneyName}
                  </Link>
                ) : (
                  request.attorneyName
                )}
              </p>
              {request.acceptedAt && (
                <p className="mt-1 text-sm text-green-700">
                  Accepted {formatDate(request.acceptedAt.toDate())}
                </p>
              )}
            </div>
          )}

        {canAccept && (
          <div className="space-y-4">
            <div>
              <Button onClick={handleAccept} disabled={accepting}>
                {accepting ? "Accepting..." : "Accept this appearance"}
              </Button>
              <p className="mt-2 text-sm text-navy-600">
                First attorney to accept gets the job. You keep 100% of the
                posted fee. The firm pays when you accept; your payment releases
                after you appear and submit the appearance report. Finish payout
                setup after you accept (about 3 minutes).
              </p>
            </div>
          </div>
        )}

        {(showPayoutSetup || payoutsSetupNeeded) &&
          isMatchedAttorney &&
          (request.status === "matched" ||
            request.status === "processing" ||
            request.status === "completed") && (
            <div className="rounded-lg border border-navy-100 bg-navy-50/50 p-4">
              <p className="font-medium text-navy-900">
                Finish payout setup to get paid
              </p>
              <p className="mt-1 text-sm text-navy-600">
                Connect your bank and SSN/EIN for 1099s — about 3 minutes. You
                receive {formatCurrency(request.budgetCents)} once you appear and
                submit your appearance report.
              </p>
              {payoutMessage ? (
                <p className="mt-3 text-sm text-navy-700">{payoutMessage}</p>
              ) : null}
              <div className="mt-4">
                <ConnectPayoutsEmbedded
                  mode="onboarding"
                  onExit={() => void refreshPayoutStatus()}
                  onError={setError}
                />
              </div>
              <div className="mt-4">
                <Button
                  variant="outline"
                  onClick={() => void refreshPayoutStatus()}
                >
                  I&apos;ve finished setup
                </Button>
              </div>
            </div>
          )}

        {showPayoutPanel && (
          <PayoutStatusPanel
            status={payoutStatus}
            role={isMatchedAttorney ? "attorney" : "firm"}
            eligibleAtLabel={eligibleAtLabel}
            attorneyName={request.attorneyName}
            amountLabel={formatCurrency(request.budgetCents)}
          />
        )}

        {reportWaitingOnHearing && (
          <p className="text-sm text-navy-600">
            The appearance report form opens at the appearance start time (
            {formatDate(request.hearingDate.toDate())}).
          </p>
        )}

        {canSubmitReport && (
          <AppearanceReportForm
            payoutLabel={formatCurrency(request.budgetCents)}
            underAdminReview={payoutStatus === "disputed" || payoutStatus === "admin_review"}
            onSubmit={handleSubmitReport}
          />
        )}

        {report && (isFirmOwner || isMatchedAttorney) && (
          <AppearanceReportView
            attorneyName={request.attorneyName}
            report={{
              appeared: report.appeared === true,
              outcome: report.outcome,
              nextHearingDate: report.nextHearingDate ?? null,
              notes: report.notes,
              attachments: report.attachments ?? [],
              submittedAt: report.submittedAt?.toDate?.() ?? null,
            }}
          />
        )}

        {(canFirmApprove || canFirmFlag) && (
          <FirmPayoutActions
            canApprove={canFirmApprove}
            canFlag={canFirmFlag}
            reportSubmitted={Boolean(report)}
            onApprove={handleApprovePayout}
            onFlag={handleFlagDispute}
          />
        )}

        {isFirmOwner && request.status === "open" && !pastExpiry && (
          <div className="space-y-3">
            <p className="text-sm text-navy-600">
              Your request is live. Attorneys who cover this county can see it.
              Only pay if you get matched — if no one accepts by{" "}
              {formatDate(request.expiresAt.toDate())}, it expires with no charge.
            </p>
            {canCancelOpen && (
              <Button
                variant="outline"
                onClick={handleCancel}
                disabled={cancelling}
              >
                {cancelling ? "Cancelling…" : "Cancel request"}
              </Button>
            )}
          </div>
        )}

        {canCancelMatched && (
          <div className="space-y-3 rounded-lg border border-navy-100 bg-navy-50/50 p-4">
            <p className="font-medium text-navy-900">Cancel matched appearance</p>
            <p className="text-sm text-navy-600">
              More than 48 hours before the{" "}
              {request.appearanceType === "deposition" ? "deposition" : "hearing"}{" "}
              (or within 2 hours of acceptance) you get a full refund. Closer
              in, {request.attorneyName || "the appearance attorney"} receives
              25% or 50% of the fee for the late cancellation. You&apos;ll see
              the exact refund before you confirm.
            </p>
            <Button
              variant="outline"
              onClick={() => void openCancelMatchedSheet()}
              disabled={cancelling}
            >
              Cancel appearance…
            </Button>
          </div>
        )}

        {isFirmOwner &&
          (request.status === "cancelled" || request.status === "expired") &&
          !(request.status === "cancelled" && request.cancellation?.charged) && (
          <p className="text-sm text-navy-600">
            {request.status === "cancelled"
              ? request.stripePaymentIntentId
                ? "You cancelled this request. If a charge was made, a refund was issued to your original payment method."
                : "You cancelled this request. No charge was made."
              : "This request expired with no match. No charge was made."}
          </p>
        )}

        {request.status === "cancelled" &&
          request.cancellation?.state === "completed" &&
          request.cancellation.charged &&
          (isFirmOwner || isMatchedAttorney) && (
            <div className="rounded-lg border border-navy-100 bg-navy-50/50 p-4 text-sm">
              <p className="font-medium text-navy-900">
                {cancellationTierLabel(request.cancellation.tier, request.appearanceType)}
              </p>
              {isFirmOwner ? (
                <p className="mt-1 text-navy-700">
                  {formatCurrency(request.cancellation.firmRefundCents)} of your{" "}
                  {formatCurrency(request.cancellation.totalChargedCents)} charge was
                  refunded to your original payment method
                  {request.cancellation.attorneyShareCents > 0
                    ? `; ${request.attorneyName || "the attorney"} received ${formatCurrency(request.cancellation.attorneyShareCents)} for the late cancellation.`
                    : "."}
                </p>
              ) : request.cancellation.attorneyShareCents > 0 ? (
                <p className="mt-1 text-navy-700">
                  You receive a{" "}
                  {formatCurrency(request.cancellation.attorneyShareCents)} late-cancellation
                  payment ({request.cancellation.attorneySharePercent}% of the fee).{" "}
                  {request.cancellation.attorneyPayoutStatus === "paid" ||
                  request.payoutStatus === "released"
                    ? "It was sent to your Stripe account."
                    : "Finish payout setup on the Earnings page to receive it."}
                </p>
              ) : (
                <p className="mt-1 text-navy-700">
                  The firm cancelled early enough that no late-cancellation payment applies.
                </p>
              )}
            </div>
          )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <CancelMatchedSheet
          open={cancelSheetOpen}
          loading={cancelQuoteLoading}
          confirming={cancelling}
          data={cancelQuote}
          error={cancelSheetError}
          notice={cancelSheetNotice}
          onConfirm={() => void confirmCancelMatched()}
          onClose={() => setCancelSheetOpen(false)}
        />
      </Card>

      {(canReview || reviews.length > 0 || myReviewExists) && (
        <Card className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-navy-900">Ratings & reviews</h2>
            <p className="mt-1 text-sm text-navy-600">
              Appearance counsel can leave a 1–5 star rating of the hiring firm after
              submitting the appearance report.
            </p>
          </div>

          {canReview && (
            <ReviewForm requestId={id} revieweeLabel={revieweeLabel} />
          )}

          {myReviewExists && !canReview && (
            <p className="text-sm text-navy-600">You already reviewed this appearance.</p>
          )}

          {reviews.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-medium uppercase text-navy-500">
                Reviews for this job
              </h3>
              <ReviewList reviews={reviews} />
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

export default function RequestDetailPage() {
  return (
    <RequireAuth>
      <RequireOnboarding>
        <Header />
        <main className="mx-auto max-w-3xl px-4 py-10">
          <RequestDetail />
        </main>
        <Footer />
      </RequireOnboarding>
    </RequireAuth>
  );
}
