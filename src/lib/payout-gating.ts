import {
  ALLOWED_ATTACHMENT_TYPES,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
} from "@/lib/constants";
import type { RequestAttachment } from "@/lib/types";

/**
 * Attorney payout lifecycle (stored as `payoutStatus` on appearance_requests).
 *
 *   held → report_submitted → approved → released
 *     │          ↘ disputed (firm/admin flag) ─┐
 *     └→ admin_review (no report 72h after hearing) ─┴→ admin: release | full refund | dismiss
 *
 * `disputed` and `admin_review` are frozen: nothing automatic (cron, webhook,
 * firm approval) may release or refund them — only an admin decision.
 * `approved` means release is authorized but the transfer has not landed yet
 * (Connect onboarding incomplete or a transient Stripe error).
 */
export const PAYOUT_STATUSES = [
  "held",
  "report_submitted",
  "disputed",
  "admin_review",
  "approved",
  "released",
  "refunded",
] as const;

/** Statuses that only a platform admin can move forward. */
export const ADMIN_ONLY_PAYOUT_STATUSES: readonly PayoutStatus[] = [
  "disputed",
  "admin_review",
];
export type PayoutStatus = (typeof PAYOUT_STATUSES)[number];

export const DISPUTE_TYPES = ["no_show", "dispute"] as const;
export type DisputeType = (typeof DISPUTE_TYPES)[number];

export const DISPUTE_TYPE_LABELS: Record<DisputeType, string> = {
  no_show: "No-show",
  dispute: "Dispute",
};

export type PayoutReleaseTrigger =
  /** Firm approves the report before the review window ends. */
  | "firm_approval"
  /** Platform admin releases (also resolves an open dispute). */
  | "admin"
  /** Cron: review window elapsed with no dispute. */
  | "review_window"
  /** Webhook: Connect became ready for an already-approved payout. */
  | "connect_ready"
  /** Firm cancelled late: pay the attorney's late-cancellation share now. */
  | "late_cancel";

const HOUR_MS = 60 * 60 * 1000;

/**
 * Firm review window (approved payout rule): the firm may flag a no-show or
 * dispute for 48h starting at the later of the hearing time or the report
 * submission; if it doesn't, the payout auto-releases when the window ends.
 * Fixed rather than env-configurable so it always matches the Terms.
 */
export const PAYOUT_REVIEW_WINDOW_HOURS = 48;
export const PAYOUT_REVIEW_WINDOW_MS = PAYOUT_REVIEW_WINDOW_HOURS * HOUR_MS;

/** Report reminders to the attorney, measured from the hearing start time. */
export const REPORT_REMINDER_FIRST_HOURS = 24;
export const REPORT_REMINDER_FINAL_HOURS = 72;

/** End of the firm review window for a report submitted at `reportSubmittedMs`. */
export function reviewWindowEndsAt(hearingMs: number, reportSubmittedMs: number): number {
  return Math.max(hearingMs, reportSubmittedMs) + PAYOUT_REVIEW_WINDOW_MS;
}

export type OverdueReportActions = {
  sendFirstReminder: boolean;
  sendFinalReminder: boolean;
  escalate: boolean;
  /** First reminder is skipped (not sent late) when the final one is already due. */
  skipFirstReminder: boolean;
};

/**
 * What the hourly cron should do for a matched booking with no report yet.
 * Each step is tracked by its own timestamp so it happens at most once.
 */
export function overdueReportActions(input: {
  appearance: Record<string, unknown>;
  now: number;
}): OverdueReportActions | null {
  const { appearance, now } = input;
  if (appearance.status !== "matched") return null;
  if (hasCompleteReport(appearance.appearanceReport)) return null;
  if (appearance.payoutStatus !== "held") return null;
  const hearingMs = toMillis(appearance.hearingDate);
  if (hearingMs == null) return null;

  const elapsed = now - hearingMs;
  const finalDue = elapsed >= REPORT_REMINDER_FINAL_HOURS * HOUR_MS;
  const firstDue = elapsed >= REPORT_REMINDER_FIRST_HOURS * HOUR_MS;

  const sendFinalReminder = finalDue && appearance.reportReminder72hSentAt == null;
  const escalate = finalDue && appearance.reportOverdueEscalatedAt == null;
  const firstPending = appearance.reportReminder24hSentAt == null;
  const sendFirstReminder = firstDue && !finalDue && firstPending;
  const skipFirstReminder = finalDue && firstPending;

  if (!sendFirstReminder && !sendFinalReminder && !escalate && !skipFirstReminder) {
    return null;
  }
  return { sendFirstReminder, sendFinalReminder, escalate, skipFirstReminder };
}

export const REPORT_OUTCOME_MIN = 10;
export const REPORT_TEXT_MAX = 4000;

export interface AppearanceReportFields {
  appeared: true;
  outcome: string;
  /** YYYY-MM-DD, or null when no further hearing was set. */
  nextHearingDate: string | null;
  notes: string;
  attachments: RequestAttachment[];
}

export type ReportValidation =
  | { ok: true; value: AppearanceReportFields }
  | { ok: false; error: string };

export function reportAttachmentPrefix(requestId: string, attorneyId: string) {
  return `appearance-reports/${requestId}/${attorneyId}/`;
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function validateAttachments(
  raw: unknown,
  prefix: string
): { ok: true; value: RequestAttachment[] } | { ok: false; error: string } {
  if (raw == null) return { ok: true, value: [] };
  if (!Array.isArray(raw)) return { ok: false, error: "Attachments must be a list." };
  if (raw.length > MAX_ATTACHMENTS) {
    return { ok: false, error: `Attach at most ${MAX_ATTACHMENTS} files.` };
  }

  const allowedTypes: readonly string[] = ALLOWED_ATTACHMENT_TYPES;
  const value: RequestAttachment[] = [];
  for (const item of raw) {
    const a = item as Partial<RequestAttachment> | null;
    if (
      !a ||
      typeof a.name !== "string" ||
      typeof a.storagePath !== "string" ||
      typeof a.contentType !== "string" ||
      typeof a.sizeBytes !== "number"
    ) {
      return { ok: false, error: "Invalid attachment." };
    }
    if (!a.storagePath.startsWith(prefix) || a.storagePath.includes("..")) {
      return { ok: false, error: "Attachment was not uploaded for this report." };
    }
    if (!allowedTypes.includes(a.contentType)) {
      return { ok: false, error: `Unsupported file type: ${a.name}` };
    }
    if (a.sizeBytes <= 0 || a.sizeBytes > MAX_ATTACHMENT_BYTES) {
      return { ok: false, error: `File too large: ${a.name}` };
    }
    value.push({
      name: a.name.slice(0, 200),
      storagePath: a.storagePath,
      contentType: a.contentType,
      sizeBytes: a.sizeBytes,
    });
  }
  return { ok: true, value };
}

/** Validate the attorney's report body (server-side source of truth). */
export function validateAppearanceReport(
  input: unknown,
  ctx: { requestId: string; attorneyId: string }
): ReportValidation {
  const body = (input ?? {}) as Record<string, unknown>;

  if (body.appeared !== true) {
    return {
      ok: false,
      error:
        "Confirm that you appeared. If you could not appear, email info@nevadaappearances.com instead of submitting a report.",
    };
  }

  const outcome = typeof body.outcome === "string" ? body.outcome.trim() : "";
  if (outcome.length < REPORT_OUTCOME_MIN) {
    return {
      ok: false,
      error: "Summarize the outcome or minute order (at least a sentence).",
    };
  }
  if (outcome.length > REPORT_TEXT_MAX) {
    return { ok: false, error: "Outcome summary is too long." };
  }

  const notes = typeof body.notes === "string" ? body.notes.trim() : "";
  if (!notes) {
    return { ok: false, error: "Add notes for the hiring firm." };
  }
  if (notes.length > REPORT_TEXT_MAX) {
    return { ok: false, error: "Notes are too long." };
  }

  let nextHearingDate: string | null = null;
  const rawNext =
    typeof body.nextHearingDate === "string" ? body.nextHearingDate.trim() : "";
  if (rawNext) {
    if (!isIsoDate(rawNext)) {
      return { ok: false, error: "Next hearing date is not a valid date." };
    }
    nextHearingDate = rawNext;
  } else if (body.noNextHearing !== true) {
    return {
      ok: false,
      error: "Enter the next hearing date, or check “No further hearing set.”",
    };
  }

  const attachments = validateAttachments(
    body.attachments,
    reportAttachmentPrefix(ctx.requestId, ctx.attorneyId)
  );
  if (!attachments.ok) return attachments;

  return {
    ok: true,
    value: {
      appeared: true,
      outcome,
      nextHearingDate,
      notes,
      attachments: attachments.value,
    },
  };
}

/** True when a stored report has every required field. */
export function hasCompleteReport(report: unknown): boolean {
  if (!report || typeof report !== "object") return false;
  const r = report as Record<string, unknown>;
  return (
    r.appeared === true &&
    typeof r.outcome === "string" &&
    r.outcome.trim().length >= REPORT_OUTCOME_MIN &&
    typeof r.notes === "string" &&
    r.notes.trim().length > 0 &&
    (r.nextHearingDate === null ||
      (typeof r.nextHearingDate === "string" && isIsoDate(r.nextHearingDate))) &&
    r.submittedAt != null
  );
}

/** Firestore Timestamp | Date | millis → millis (null when absent/invalid). */
export function toMillis(raw: unknown): number | null {
  if (raw == null) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  if (raw instanceof Date) {
    const ms = raw.getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  if (typeof raw === "object") {
    const obj = raw as { toMillis?: () => number; toDate?: () => Date };
    if (typeof obj.toMillis === "function") return obj.toMillis();
    if (typeof obj.toDate === "function") return obj.toDate().getTime();
  }
  return null;
}

type AppearanceLike = Record<string, unknown>;

/** Effective payout status, including legacy docs that predate `payoutStatus`. */
export function effectivePayoutStatus(
  appearance: AppearanceLike,
  earning?: Record<string, unknown> | null
): PayoutStatus | null {
  const stored = appearance.payoutStatus;
  if (typeof stored === "string" && (PAYOUT_STATUSES as readonly string[]).includes(stored)) {
    return stored as PayoutStatus;
  }
  if (earning?.status === "paid") return "released";
  if (earning?.status === "refunded") return "refunded";
  if (appearance.status === "matched" || appearance.status === "completed") {
    return hasCompleteReport(appearance.appearanceReport) ? "report_submitted" : "held";
  }
  return null;
}

/** Returns an error message, or null when the attorney may submit a report. */
export function reportSubmissionError(input: {
  appearance: AppearanceLike;
  uid: string;
  now: number;
}): string | null {
  const { appearance, uid, now } = input;
  if (appearance.attorneyId !== uid) {
    return "Only the assigned appearance attorney can submit the report.";
  }
  if (hasCompleteReport(appearance.appearanceReport)) {
    return "Your appearance report was already submitted.";
  }
  // `completed` without a report = legacy "mark complete" before reports existed.
  if (appearance.status !== "matched" && appearance.status !== "completed") {
    return "Reports can only be submitted for matched appearances.";
  }
  const status = effectivePayoutStatus(appearance);
  if (
    status === "refunded" ||
    status === "released" ||
    (appearance.status === "completed" && appearance.payoutTransferPending === false)
  ) {
    return "This appearance is closed.";
  }
  const hearingMs = toMillis(appearance.hearingDate);
  if (hearingMs == null) return "This appearance has no hearing date.";
  if (now < hearingMs) {
    return "You can submit the report once the appearance start time has passed.";
  }
  return null;
}

/** Returns an error message, or null when the actor may flag a no-show/dispute. */
export function disputeFlagError(input: {
  appearance: AppearanceLike;
  actor: "firm" | "admin";
  uid: string;
  now: number;
}): string | null {
  const { appearance, actor, uid, now } = input;
  if (actor === "firm" && appearance.firmId !== uid) {
    return "Only the hiring firm can flag this appearance.";
  }
  if (appearance.status !== "matched" && appearance.status !== "completed") {
    return "Only matched or reported appearances can be flagged.";
  }
  const status = effectivePayoutStatus(appearance);
  if (status === "released") {
    return "The attorney payout was already released. Email info@nevadaappearances.com for help.";
  }
  if (status === "refunded") return "This appearance was refunded.";
  if (status === "disputed" || status === "admin_review") {
    return "This appearance is already under admin review.";
  }
  if (status === "approved" && actor === "firm") {
    return "The attorney payout was already approved. Email info@nevadaappearances.com for help.";
  }
  if (actor === "firm") {
    const hearingMs = toMillis(appearance.hearingDate);
    if (hearingMs != null && now < hearingMs) {
      return "Before the hearing starts, cancel the appearance instead of flagging it.";
    }
    const deadline = firmFlagDeadline(appearance);
    if (deadline != null && now >= deadline) {
      return "The 48-hour review window for this appearance has ended. Email info@nevadaappearances.com for help.";
    }
  }
  return null;
}

/**
 * Last moment the firm may flag: 48h after the later of the hearing time or
 * the report submission. Null while no report exists (window not started —
 * the firm can flag a no-show any time after the hearing).
 */
export function firmFlagDeadline(appearance: AppearanceLike): number | null {
  if (!hasCompleteReport(appearance.appearanceReport)) return null;
  const report = appearance.appearanceReport as Record<string, unknown>;
  const stored = toMillis(appearance.payoutEligibleAt);
  if (stored != null) return stored;
  const submittedMs = toMillis(report.submittedAt);
  const hearingMs = toMillis(appearance.hearingDate);
  if (submittedMs == null || hearingMs == null) return null;
  return reviewWindowEndsAt(hearingMs, submittedMs);
}

export type ReleaseDecision =
  | { ok: true }
  | {
      ok: false;
      code:
        | "already_paid"
        | "refunded"
        | "no_report"
        | "disputed"
        | "review_window"
        | "not_approved"
        | "invalid_amount";
      reason: string;
    };

/** Pure gate: may the attorney's held fee be transferred right now? */
export function evaluatePayoutRelease(input: {
  appearance: AppearanceLike;
  earning: Record<string, unknown>;
  trigger: PayoutReleaseTrigger;
  now: number;
}): ReleaseDecision {
  const { appearance, earning, trigger, now } = input;

  if (earning.status === "paid") {
    return { ok: false, code: "already_paid", reason: "Payout already released." };
  }
  if (earning.status === "refunded" || earning.status === "refunding") {
    return { ok: false, code: "refunded", reason: "This appearance was refunded." };
  }

  // A late-cancellation share is owed without a report (the appearance never
  // happens); its amount is already reduced to the share on the earning.
  if (earning.lateCancel === true) {
    if (appearance.status !== "cancelled") {
      return { ok: false, code: "not_approved", reason: "Cancellation is not complete." };
    }
    if (trigger === "connect_ready" && appearance.payoutStatus !== "approved") {
      return { ok: false, code: "not_approved", reason: "Payout has not been approved for release." };
    }
    return validAmount(earning.amountCents);
  }
  if (trigger === "late_cancel") {
    return { ok: false, code: "not_approved", reason: "No late-cancellation share is owed." };
  }

  if (appearance.status === "cancelled" || appearance.payoutStatus === "refunded") {
    return { ok: false, code: "refunded", reason: "This appearance was refunded." };
  }

  if (!hasCompleteReport(appearance.appearanceReport)) {
    return {
      ok: false,
      code: "no_report",
      reason: "The attorney has not submitted the appearance report.",
    };
  }

  const status = effectivePayoutStatus(appearance, earning);
  if (status && ADMIN_ONLY_PAYOUT_STATUSES.includes(status) && trigger !== "admin") {
    return {
      ok: false,
      code: "disputed",
      reason: "Payout is frozen pending admin review.",
    };
  }

  if (trigger === "review_window") {
    const eligibleAt = firmFlagDeadline(appearance) ?? Infinity;
    if (now < eligibleAt) {
      return {
        ok: false,
        code: "review_window",
        reason: "The firm review window has not ended yet.",
      };
    }
  }

  if (trigger === "connect_ready" && status !== "approved") {
    return {
      ok: false,
      code: "not_approved",
      reason: "Payout has not been approved for release.",
    };
  }

  return validAmount(earning.amountCents);
}

function validAmount(amount: unknown): ReleaseDecision {
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0) {
    return { ok: false, code: "invalid_amount", reason: "Invalid earning amount." };
  }
  return { ok: true };
}

export type PayoutViewerRole = "attorney" | "firm" | "admin";

/** Human-readable status line for each audience. */
export function describePayoutStatus(
  status: PayoutStatus | null,
  role: PayoutViewerRole,
  opts: { eligibleAtLabel?: string; attorneyName?: string } = {}
): { title: string; body: string; tone: "info" | "warn" | "success" | "danger" } | null {
  const attorney = opts.attorneyName || "the appearance attorney";
  switch (status) {
    case "held":
      return role === "attorney"
        ? {
            title: "Payment releases once you submit your appearance report",
            body: "The firm has paid and your fee is held securely. After the appearance, submit the report below. Your fee releases automatically 48 hours after you submit it unless the firm flags an issue. We'll remind you 24 and 72 hours after the appearance; reports not filed within 72 hours go to admin review.",
            tone: "info",
          }
        : {
            title: "Awaiting appearance report",
            body: `Your payment is held by Nevada Appearances. ${attorney}'s fee is released only after they appear and submit the appearance report. If they didn't appear, flag a no-show and an admin will review it.`,
            tone: "info",
          };
    case "report_submitted":
      return role === "attorney"
        ? {
            title: "Report submitted — payout releasing soon",
            body: `The firm has 48 hours to review your report${opts.eligibleAtLabel ? ` (until ${opts.eligibleAtLabel})` : ""}. Your fee releases automatically then unless they flag a no-show or dispute.`,
            tone: "info",
          }
        : {
            title: "Appearance report submitted",
            body: `Review the report below. You have 48 hours to flag a no-show or dispute${opts.eligibleAtLabel ? ` (until ${opts.eligibleAtLabel})` : ""}; otherwise the attorney's fee releases automatically.`,
            tone: "info",
          };
    case "approved":
      return {
        title: "Payout approved",
        body:
          role === "attorney"
            ? "Your payout is approved. It transfers as soon as your Stripe payout setup is complete."
            : "The attorney's payout is approved and transferring.",
        tone: "success",
      };
    case "released":
      return {
        title: "Payout released",
        body:
          role === "attorney"
            ? "Your fee was transferred to your Stripe account."
            : "The appearance fee was released to the attorney.",
        tone: "success",
      };
    case "disputed":
      return {
        title: "Under admin review",
        body:
          role === "attorney"
            ? "The firm flagged this appearance. Payout is frozen until a Nevada Appearances admin reviews it and decides — we'll email you."
            : "Payout is frozen until a Nevada Appearances admin reviews the flag and decides to release it, refund your charge in full, or dismiss the flag. Nothing happens automatically.",
        tone: "danger",
      };
    case "admin_review":
      return {
        title: "Report overdue — under admin review",
        body:
          role === "attorney"
            ? "No appearance report was filed within 72 hours of the appearance, so this payout moved to admin review. Submit your report now if you haven't — an admin decides before any payout."
            : `${attorney} hasn't filed the appearance report within 72 hours of the appearance. Payment stays held while a Nevada Appearances admin reviews it.`,
        tone: "danger",
      };
    case "refunded":
      return {
        title: "Refunded",
        body:
          role === "attorney"
            ? "This appearance was refunded to the firm. No payout will be made."
            : "This appearance was refunded.",
        tone: "warn",
      };
    default:
      return null;
  }
}
