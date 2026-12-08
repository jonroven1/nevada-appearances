import type { MatchedCancellationRecord } from "./cancellation-policy";
import type { Timestamp } from "firebase/firestore";
import type {
  APPEARANCE_TYPES,
  CASE_TYPES,
  DEPOSITION_HEARING_TYPE,
  PRACTICE_AREAS,
  REQUEST_STATUSES,
  SelectableHearingType,
  USER_ROLES,
} from "./constants";
import type { AttorneyVerificationStatus } from "./attorney-verification";
import type {
  AppearanceReportFields,
  DisputeType,
  PayoutStatus,
} from "./payout-gating";

export type UserRole = (typeof USER_ROLES)[number];
export type AppearanceType = (typeof APPEARANCE_TYPES)[number]["value"];
export type HearingType = SelectableHearingType | typeof DEPOSITION_HEARING_TYPE;
export type PracticeArea = (typeof PRACTICE_AREAS)[number];
export type CaseType = (typeof CASE_TYPES)[number];
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export type PricingTier = "minimum" | "recommended" | "better_offer";

export interface RequestAttachment {
  name: string;
  storagePath: string;
  contentType: string;
  sizeBytes: number;
}


export interface UserProfile {
  uid: string;
  email: string;
  role: UserRole;
  firstName: string;
  lastName: string;
  /** @deprecated Legacy field from earlier profiles */
  displayName?: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  firmName?: string;
  barNumber?: string;
  website?: string;
  stripeCustomerId?: string;
  stripeConnectAccountId?: string;
  stripeConnectPayoutsEnabled?: boolean;
  /** True when Stripe has verified SSN/EIN for 1099 tax reporting. */
  stripeConnectTaxReportingReady?: boolean;
  /** Attorneys: receive email when a matching county job is posted (default true). */
  emailAlertsEnabled?: boolean;
  /**
   * Attorneys: receive SMS job alerts. Explicit opt-in only —
   * missing/undefined means do not text (`=== true` required).
   */
  smsAlertsEnabled?: boolean;
  /** When the attorney last opted in to SMS (Firestore Timestamp). */
  smsConsentAt?: Timestamp;
  /** Where consent was collected: signup_web_form | settings | keyword_start */
  smsConsentSource?: string;
  /** Version string of the consent checkbox copy (e.g. v1-2026-12). */
  smsConsentText?: string;
  /** When the attorney opted out (settings or STOP keyword). */
  smsOptOutAt?: Timestamp;
  /** When the one-time opt-in confirmation SMS was sent. */
  smsOptInConfirmSentAt?: Timestamp;
  /** Platform admin — set only via Admin SDK / admin API, not client self-service. */
  isAdmin?: boolean;
  hasPaymentMethod: boolean;
  onboardingComplete: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AttorneyPublicProfile {
  uid: string;
  firstName: string;
  lastName: string;
  /** @deprecated Legacy field from earlier profiles */
  displayName?: string;
  barNumber: string;
  website?: string;
  /** Counties for in-person appearance notifications (1–10) */
  counties: string[];
  /** Counties for remote appearance notifications (0–10) */
  remoteCounties: string[];
  practiceAreas: PracticeArea[];
  courts: string[];
  appearanceFee: number;
  bio?: string;
  rating: number;
  ratingCount: number;
  completedAppearances: number;
  /**
   * Legacy boolean kept in sync with verificationStatus === "approved".
   * Read verificationStatus instead (set by a platform admin).
   */
  verified: boolean;
  /** Absent on legacy docs until migration — treat via normalizeVerificationStatus. */
  verificationStatus?: AttorneyVerificationStatus;
  barRecordUrl?: string;
  /** Status observed on the State Bar record at last admin check (e.g. Active). */
  barStatusAtCheck?: string;
  /** Storage path for the retained State Bar of Nevada record PDF. */
  barRecordPdfPath?: string;
  verifiedBy?: string;
  verifiedAt?: Timestamp;
  rejectionReason?: string;
  /** @deprecated Prefer barStatusAtCheck */
  barStatus?: string;
  /** @deprecated Prefer verifiedAt */
  barVerifiedAt?: Timestamp;
  updatedAt: Timestamp;
}

/** Public profile for hiring firms / attorneys (role: firm). */
export interface FirmPublicProfile {
  uid: string;
  firmName: string;
  firstName: string;
  lastName: string;
  /** @deprecated Legacy field from earlier profiles */
  displayName?: string;
  website?: string;
  city?: string;
  rating: number;
  ratingCount: number;
  completedAppearances: number;
  updatedAt: Timestamp;
}

export type ReviewRevieweeRole = "firm" | "attorney";

/** Star rating + optional comment left after a completed appearance. */
export interface AppearanceReview {
  id: string;
  requestId: string;
  reviewerId: string;
  reviewerName: string;
  reviewerRole: ReviewRevieweeRole;
  revieweeId: string;
  revieweeRole: ReviewRevieweeRole;
  revieweeName: string;
  rating: number;
  comment?: string;
  createdAt: Timestamp;
}

export interface AppearanceRequest {
  id: string;
  firmId: string;
  firmName: string;
  status: RequestStatus;
  county: string;
  court: string;
  /** Street address of the courthouse or deposition location. */
  address?: string;
  department?: string;
  hearingDate: Timestamp;
  hearingType: HearingType;
  appearanceType: AppearanceType;
  /** Required on new posts; may be absent on legacy requests. */
  caseNumber?: string;
  /** Required on new posts; may be absent on legacy requests. */
  caseName?: string;
  caseType: string;
  depositionHours?: number;
  isRemote: boolean;
  pricingTier: PricingTier;
  minimumBudgetCents: number;
  recommendedBudgetCents: number;
  betterOfferBudgetCents: number;
  attachments: RequestAttachment[];
  /** @deprecated Auto-adjust pricing was removed; kept optional for legacy docs. */
  autoBoostEnabled?: boolean;
  boostCount?: number;
  lastBoostedAt?: Timestamp;
  notes?: string;
  budgetCents: number;
  platformFeeCents: number;
  /** Pass-through of Stripe card fee (~2.9% + $0.30 on appearance + matched booking fee). */
  cardProcessingFeeCents?: number;
  totalCents: number;
  attorneyId?: string;
  attorneyName?: string;
  acceptedAt?: Timestamp;
  /** True while attorney is locked and firm still needs to add/confirm card. */
  awaitingFirmPayment?: boolean;
  /** True when firm was charged on-platform pending Connect transfer. */
  payoutTransferPending?: boolean;
  expiresAt: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  stripePaymentIntentId?: string;
  stripeRefundId?: string;
  cancelledAt?: Timestamp;
  cancelReason?: string;
  /** Matched-cancel terms (Section 4.3) — see src/lib/matched-cancel.ts. */
  cancellation?: Omit<MatchedCancellationRecord, "requestedAt"> & {
    requestedAt?: Timestamp;
    completedAt?: Timestamp;
  };
  /** Set after firm + attorney match-complete emails are claimed/sent. */
  matchEmailsSentAt?: Timestamp;
  /** Attorney payout gate — see src/lib/payout-gating.ts. */
  payoutStatus?: PayoutStatus;
  appearanceReport?: AppearanceReport;
  /** Auto-release time (report submittedAt + review window). */
  payoutEligibleAt?: Timestamp;
  payoutApprovedAt?: Timestamp;
  payoutReleasedAt?: Timestamp;
  stripeTransferId?: string;
  dispute?: AppearanceDispute;
  /** Set when no report was filed within 72h of the hearing (cron escalation). */
  adminReview?: {
    reason: "missing_report";
    escalatedAt: Timestamp;
    resolvedAt?: Timestamp;
    resolution?: "released" | "refunded" | "dismissed";
    resolvedBy?: string;
    resolutionNote?: string;
  };
  /** Report reminder tracking — each is sent at most once. */
  reportReminder24hSentAt?: Timestamp;
  reportReminder24hSkippedAt?: Timestamp;
  reportReminder72hSentAt?: Timestamp;
  reportOverdueEscalatedAt?: Timestamp;
}

export interface AppearanceReport extends AppearanceReportFields {
  submittedAt: Timestamp;
  submittedBy: string;
}

export interface AppearanceDispute {
  type: DisputeType;
  reason: string;
  flaggedBy: string;
  flaggedByRole: "firm" | "admin";
  flaggedAt: Timestamp;
  resolvedAt?: Timestamp;
  resolution?: "released" | "refunded" | "dismissed";
  resolvedBy?: string;
  resolutionNote?: string;
}

/**
 * held = firm charged, waiting on appearance report;
 * report_submitted = report in, firm review window running;
 * disputed = firm/admin flagged before release (frozen until admin decides);
 * admin_review = no report 72h after the hearing (frozen until admin decides);
 * releasing = transfer claimed (in flight);
 * pending_payout = release approved but Connect not ready / transfer retrying.
 */
export type EarningStatus =
  | "pending"
  | "held"
  | "report_submitted"
  | "disputed"
  | "admin_review"
  | "releasing"
  | "refunding"
  | "pending_payout"
  | "paid"
  | "failed"
  | "refunded";

/** Contact form submission persisted by /api/contact (Admin SDK). */
export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  remoteIp?: string | null;
  userAgent?: string | null;
  emailSent: boolean;
  emailError?: string;
  createdAt: Timestamp;
}

/** Feedback survey submission persisted by /api/feedback (Admin SDK). */
export interface FeedbackSurvey {
  id: string;
  role: "hiring_firm" | "appearance_attorney" | "other";
  overallRating: number;
  easeOfUseRating: number;
  recommend: "yes" | "maybe" | "no";
  whatWentWell?: string;
  whatToImprove?: string;
  name?: string;
  email?: string;
  allowFollowUp: boolean;
  remoteIp?: string | null;
  userAgent?: string | null;
  emailSent: boolean;
  emailError?: string;
  createdAt: Timestamp;
}

export interface AttorneyEarning {
  id: string;
  requestId: string;
  attorneyId: string;
  firmId: string;
  amountCents: number;
  platformFeeCents: number;
  totalChargedCents: number;
  status: EarningStatus;
  stripePaymentIntentId?: string;
  stripeTransferId?: string;
  stripeRefundId?: string;
  county?: string | null;
  court?: string | null;
  caseName?: string | null;
  hearingDate?: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  paidAt?: Timestamp;
  refundedAt?: Timestamp;
  /** Firm cancelled late: `amountCents` is the attorney's share (Terms 4.3). */
  lateCancel?: boolean;
  lateCancelTier?: string;
  originalAmountCents?: number;
}
