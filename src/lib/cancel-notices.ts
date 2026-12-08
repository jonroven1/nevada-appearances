import { FieldValue, type DocumentData, type Firestore } from "firebase-admin/firestore";
import { adminAlertPhones } from "@/lib/admin-alerts";
import { cancellationTierLabel, type CancellationTier } from "@/lib/cancellation-policy";
import { OPS_NOTIFY_EMAIL } from "@/lib/constants";
import { appUrl, sendBrandedEmail, sendOpsEventEmail } from "@/lib/email";
import { renderBrandedEmail, type RenderedEmail } from "@/lib/email-layout";
import { sendPushToUser } from "@/lib/push";
import { isSmsConfigured, sendSms, toE164Us } from "@/lib/sms";
import { isSmsOptedIn } from "@/lib/sms-consent";
import { formatCurrency, formatDate, formatFullName } from "@/lib/utils";

/** Hearings closer than this to the cancel are flagged urgent everywhere. */
export const URGENT_CANCEL_WINDOW_MS = 24 * 60 * 60 * 1000;

export type CancelActor = "firm" | "admin";

export type CancelNoticeContext = {
  requestId: string;
  cancelledBy: CancelActor;
  urgent: boolean;
  caseName: string;
  caseNumber: string;
  /** "Chen v. Luo, et al. (2:26-ap-01269-DS)" */
  caseTitle: string;
  court: string;
  courtroom: string;
  address: string;
  /** "Tue, Dec 8, 2026, 1:00 PM PT", or "" when the hearing date is unknown. */
  hearingWhen: string;
  firmName: string;
  attorneyName: string;
  refunded: boolean;
  refundAmountLabel: string;
  /** Late cancellation (Terms 4.3): attorney paid a share, firm partially refunded. */
  lateCancel: LateCancelNotice | null;
};

export type LateCancelNotice = {
  tier: CancellationTier;
  tierLabel: string;
  sharePercent: number;
  attorneyShareLabel: string;
  appearanceFeeLabel: string;
  totalChargedLabel: string;
  /** Matched booking fee + card processing kept on the retained amounts. */
  retainedFeesLabel: string;
  /** Share is held until the attorney finishes Stripe payout setup. */
  payoutPending: boolean;
};

/** Reads the `cancellation` record written by the matched-cancel flow. */
export function lateCancelNoticeFrom(
  cancellation: unknown,
  appearanceType?: unknown
): LateCancelNotice | null {
  if (!cancellation || typeof cancellation !== "object") return null;
  const c = cancellation as Record<string, unknown>;
  const share = Number(c.attorneyShareCents);
  if (!Number.isInteger(share) || share <= 0) return null;
  const tier = c.tier as CancellationTier;
  return {
    tier,
    tierLabel: cancellationTierLabel(tier, appearanceType),
    sharePercent: Number(c.attorneySharePercent) || 0,
    attorneyShareLabel: formatCurrency(share),
    appearanceFeeLabel: formatCurrency(Number(c.appearanceFeeCents) || 0),
    totalChargedLabel: formatCurrency(Number(c.totalChargedCents) || 0),
    retainedFeesLabel: formatCurrency(
      (Number(c.retainedPlatformFeeCents) || 0) + (Number(c.retainedCardProcessingCents) || 0)
    ),
    payoutPending: c.attorneyPayoutStatus !== "paid",
  };
}

export type NoticeStatus = "sent" | "skipped" | "failed";
export type NoticeResult = { status: NoticeStatus; detail?: string };

export type CancelNoticeChannel =
  | "attorneyEmail"
  | "attorneySms"
  | "attorneyPush"
  | "firmEmail"
  | "opsEmail"
  | "adminSms";

export type CancelNoticeResults = Record<CancelNoticeChannel, NoticeResult>;

export type NotifyMatchedCancelOutcome =
  | { notified: true; results: CancelNoticeResults }
  | { notified: false; reason: "already_notified" | "not_found" | "error" };

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toDate(raw: unknown): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  if (typeof raw === "object" && "toDate" in raw) {
    try {
      const d = (raw as { toDate: () => Date }).toDate();
      return Number.isNaN(d.getTime()) ? null : d;
    } catch {
      return null;
    }
  }
  return null;
}

export function isUrgentCancel(hearingDate: unknown, now: number): boolean {
  const hearing = toDate(hearingDate);
  if (!hearing) return false;
  const lead = hearing.getTime() - now;
  return lead > 0 && lead <= URGENT_CANCEL_WINDOW_MS;
}

export function buildCancelNoticeContext(input: {
  requestId: string;
  appearance: DocumentData;
  cancelledBy: CancelActor;
  refunded: boolean;
  refundAmountCents?: number;
  now: number;
}): CancelNoticeContext {
  const a = input.appearance;
  const caseName = str(a.caseName);
  const caseNumber = str(a.caseNumber);
  const caseTitle =
    caseName && caseNumber
      ? `${caseName} (${caseNumber})`
      : caseName || caseNumber || "your appearance";
  const hearing = toDate(a.hearingDate);
  const refundCents =
    input.refundAmountCents ?? (typeof a.totalCents === "number" ? a.totalCents : 0);
  return {
    requestId: input.requestId,
    cancelledBy: input.cancelledBy,
    urgent: isUrgentCancel(a.hearingDate, input.now),
    caseName,
    caseNumber,
    caseTitle,
    court: str(a.court),
    courtroom: str(a.department),
    address: a.isRemote ? "Remote" : str(a.address),
    hearingWhen: hearing ? formatDate(hearing) : "",
    firmName: str(a.firmName) || "The hiring firm",
    attorneyName: str(a.attorneyName) || "the appearance attorney",
    refunded: input.refunded,
    refundAmountLabel: formatCurrency(refundCents),
    lateCancel: lateCancelNoticeFrom(a.cancellation, a.appearanceType),
  };
}

/** Attorney-facing payment sentence for email (full sentences). */
export function attorneyPaymentText(ctx: CancelNoticeContext): string {
  const late = ctx.lateCancel;
  if (!late) {
    return "No appearance report is needed. This cancellation was early enough that no late-cancellation payment applies, so there is nothing more for you to do.";
  }
  const delivery = late.payoutPending
    ? "Finish your Stripe payout setup on the Earnings page to receive it; we're holding it for you until then."
    : "It has been sent to your Stripe account.";
  return `No appearance report is needed. Because the firm cancelled late, you'll receive a ${late.attorneyShareLabel} late-cancellation payment (${late.sharePercent}% of the ${late.appearanceFeeLabel} appearance fee). ${delivery}`;
}

function detailRows(ctx: CancelNoticeContext) {
  return [
    { label: "Case name", value: ctx.caseName },
    { label: "Case number", value: ctx.caseNumber },
    { label: "Court", value: ctx.court },
    { label: "Courtroom", value: ctx.courtroom },
    { label: "Address", value: ctx.address },
    { label: "Hearing (PT)", value: ctx.hearingWhen },
  ].filter((row) => row.value);
}

function requestUrl(ctx: CancelNoticeContext): string {
  return `${appUrl()}/requests/${ctx.requestId}`;
}

export function renderAttorneyCancelEmail(
  ctx: CancelNoticeContext,
  attorneyFirstName: string
): { subject: string; email: RenderedEmail } {
  const when = ctx.hearingWhen ? `, ${ctx.hearingWhen}` : "";
  const subject = `Cancelled: ${ctx.urgent ? "URGENT — " : ""}do not appear — ${ctx.caseTitle}${when}`;
  const who =
    ctx.cancelledBy === "firm"
      ? `${ctx.firmName} has cancelled the appearance you accepted.`
      : "Nevada Appearances has cancelled the appearance you accepted.";

  const email = renderBrandedEmail({
    preheader: `Please do not appear. ${ctx.caseTitle}${when} is cancelled.`,
    greeting: `Hi ${attorneyFirstName || "counsel"},`,
    blocks: [
      ...(ctx.urgent
        ? [
            {
              type: "paragraph" as const,
              text: "URGENT: this hearing is less than 24 hours away.",
            },
          ]
        : []),
      { type: "paragraph", text: who },
      { type: "heading", text: "Please do not appear." },
      { type: "details", rows: detailRows(ctx) },
      { type: "paragraph", text: attorneyPaymentText(ctx) },
      {
        type: "paragraph",
        text: "We apologize for any late notice, and thank you for making yourself available to cover this appearance.",
      },
    ],
    cta: { label: "View the cancelled request", url: requestUrl(ctx) },
  });
  return { subject, email };
}

export function renderFirmCancelEmail(
  ctx: CancelNoticeContext,
  firmContactName: string
): { subject: string; email: RenderedEmail } {
  const subject = ctx.refunded
    ? `Cancelled: ${ctx.caseTitle} — ${ctx.refundAmountLabel} refunded${ctx.lateCancel ? " (late cancellation)" : ""}`
    : `Cancelled: ${ctx.caseTitle}`;
  const intro =
    ctx.cancelledBy === "firm"
      ? "Your appearance request has been cancelled."
      : "Nevada Appearances has cancelled your appearance request.";
  const late = ctx.lateCancel;
  const refundLine = !ctx.refunded
    ? "There was no successful charge on this request, so there is nothing to refund."
    : late
      ? `This was a ${late.tierLabel.toLowerCase()} under Section 4.3 of our Terms. Of your ${late.totalChargedLabel} charge, ${ctx.refundAmountLabel} has been refunded to your original payment method. ${ctx.attorneyName} receives ${late.attorneyShareLabel} (${late.sharePercent}% of the appearance fee) for the late cancellation, and the matched booking fee and card processing on those amounts (${late.retainedFeesLabel}) are not refunded. The refund usually appears on your statement within 5–10 business days.`
      : `A full refund of ${ctx.refundAmountLabel} has been issued to your original payment method. It usually appears on your statement within 5–10 business days.`;

  const email = renderBrandedEmail({
    preheader: ctx.refunded
      ? `${ctx.caseTitle} is cancelled and ${ctx.refundAmountLabel} was refunded.`
      : `${ctx.caseTitle} is cancelled.`,
    greeting: `Hi ${firmContactName || ctx.firmName},`,
    blocks: [
      { type: "paragraph", text: intro },
      { type: "paragraph", text: refundLine },
      {
        type: "details",
        rows: [
          ...detailRows(ctx),
          { label: "Appearance attorney", value: ctx.attorneyName },
          ...(ctx.refunded ? [{ label: "Refund", value: ctx.refundAmountLabel }] : []),
          ...(late
            ? [
                { label: "Attorney late-cancellation payment", value: late.attorneyShareLabel },
                { label: "Booking fee + card processing kept", value: late.retainedFeesLabel },
              ]
            : []),
        ],
      },
      {
        type: "paragraph",
        text: `We've told ${ctx.attorneyName} not to appear.`,
      },
      {
        type: "paragraph",
        text: "If you need coverage again, you can post a new request anytime.",
      },
    ],
    cta: { label: "Post a new request", url: `${appUrl()}/requests/new` },
  });
  return { subject, email };
}

/** ASCII only (no em dashes) so the text stays in the cheaper GSM-7 encoding. */
export function buildAttorneyCancelSms(ctx: CancelNoticeContext): string {
  const where = ctx.courtroom || ctx.court;
  const details = [ctx.caseTitle, ctx.hearingWhen, where].filter(Boolean).join(", ");
  const payment = ctx.lateCancel
    ? `You'll receive a ${ctx.lateCancel.attorneyShareLabel} late-cancel payment${ctx.lateCancel.payoutPending ? " (finish payout setup to get it)" : ""}.`
    : "No late-cancel payment applies.";
  return `Nevada Appearances: ${ctx.urgent ? "URGENT - " : ""}CANCELLED - please do not appear. ${details}. No appearance report needed. ${payment} Sorry for any late notice. ${requestUrl(ctx)}`;
}

export function buildAttorneyCancelPush(ctx: CancelNoticeContext): {
  title: string;
  body: string;
  path: string;
} {
  return {
    title: `${ctx.urgent ? "URGENT: " : ""}Cancelled: do not appear`,
    body: `${[ctx.caseTitle, ctx.hearingWhen].filter(Boolean).join(" · ")}. No appearance report needed.${ctx.lateCancel ? ` You'll receive ${ctx.lateCancel.attorneyShareLabel} for the late cancellation.` : ""}`,
    path: `/requests/${ctx.requestId}`,
  };
}

function label(result: NoticeResult): string {
  return result.detail ? `${result.status} (${result.detail})` : result.status;
}

export function buildAdminCancelSms(
  ctx: CancelNoticeContext,
  attorney: Pick<CancelNoticeResults, "attorneyEmail" | "attorneySms" | "attorneyPush">
): string {
  return `Nevada Appearances admin: URGENT matched cancel by ${ctx.cancelledBy}. ${ctx.caseTitle}, ${ctx.hearingWhen || "hearing date unknown"}. Attorney ${ctx.attorneyName} - email ${attorney.attorneyEmail.status}, SMS ${attorney.attorneySms.status}, push ${attorney.attorneyPush.status}. ${requestUrl(ctx)}`;
}

// Loaded lazily: posthog-server is server-only and this module is imported widely.
let posthogServer: Promise<typeof import("@/lib/posthog-server")> | undefined;

async function reportError(
  error: unknown,
  input: { distinctId: string; properties: Record<string, unknown> }
): Promise<void> {
  try {
    posthogServer ??= import("@/lib/posthog-server");
    const { captureServerException } = await posthogServer;
    await captureServerException(error, input);
  } catch (err) {
    console.error("Cancel notice error report failed:", err);
  }
}

function fromSendResult(r: { sent: boolean; skipped?: string; error?: string }): NoticeResult {
  if (r.sent) return { status: "sent" };
  if (r.error) return { status: "failed", detail: r.error.slice(0, 200) };
  return { status: "skipped", detail: r.skipped };
}

async function attempt(fn: () => Promise<NoticeResult>): Promise<NoticeResult> {
  try {
    return await fn();
  } catch (error) {
    return {
      status: "failed",
      detail: (error instanceof Error ? error.message : String(error)).slice(0, 200),
    };
  }
}

/**
 * Tell the matched attorney (email, SMS, push), the firm (email) and ops that a
 * matched appearance was cancelled. Call after the request is marked cancelled.
 *
 * Idempotent: the first caller claims `cancelNotices.claimedAt` in a
 * transaction, so a retried cancel never re-sends. Never throws — notification
 * problems must not undo or block the refund.
 */
export async function notifyMatchedCancel(
  db: Firestore,
  input: {
    requestId: string;
    cancelledBy: CancelActor;
    refunded: boolean;
    refundAmountCents?: number;
    now?: number;
  }
): Promise<NotifyMatchedCancelOutcome> {
  const { requestId } = input;
  const requestRef = db.collection("appearance_requests").doc(requestId);

  try {
    const appearance = await db.runTransaction(async (tx) => {
      const snap = await tx.get(requestRef);
      if (!snap.exists) return null;
      const data = snap.data()!;
      if (data.cancelNotices?.claimedAt) return "claimed" as const;
      tx.update(requestRef, {
        "cancelNotices.claimedAt": FieldValue.serverTimestamp(),
        "cancelNotices.cancelledBy": input.cancelledBy,
      });
      return data;
    });
    if (appearance === null) return { notified: false, reason: "not_found" };
    if (appearance === "claimed") return { notified: false, reason: "already_notified" };

    const ctx = buildCancelNoticeContext({
      requestId,
      appearance,
      cancelledBy: input.cancelledBy,
      refunded: input.refunded,
      refundAmountCents: input.refundAmountCents,
      now: input.now ?? Date.now(),
    });

    const attorneyId = str(appearance.attorneyId);
    const firmId = str(appearance.firmId);
    const [attorneySnap, firmSnap] = await Promise.all([
      attorneyId ? db.collection("users").doc(attorneyId).get() : null,
      firmId ? db.collection("users").doc(firmId).get() : null,
    ]);
    const attorney = attorneySnap?.data() ?? {};
    const firm = firmSnap?.data() ?? {};
    const attorneyEmail = str(attorney.email);
    const firmEmail = str(firm.email);
    const attorneyFirst =
      str(attorney.firstName) || ctx.attorneyName.split(/\s+/)[0] || "counsel";
    const firmContact = formatFullName(str(firm.firstName), str(firm.lastName));

    const [attorneyEmailResult, attorneySmsResult, attorneyPushResult, firmEmailResult] =
      await Promise.all([
        attempt(async () => {
          if (!attorneyEmail.includes("@")) {
            return { status: "skipped", detail: "no attorney email" };
          }
          const { subject, email } = renderAttorneyCancelEmail(ctx, attorneyFirst);
          return fromSendResult(
            await sendBrandedEmail({ to: attorneyEmail, subject, email, bcc: OPS_NOTIFY_EMAIL })
          );
        }),
        attempt(async () => {
          if (!isSmsConfigured()) return { status: "skipped", detail: "Twilio not configured" };
          if (!toE164Us(str(attorney.phone))) return { status: "skipped", detail: "no phone" };
          if (!isSmsOptedIn(attorney.smsAlertsEnabled)) {
            return { status: "skipped", detail: "not opted in to SMS" };
          }
          return fromSendResult(
            await sendSms({ to: str(attorney.phone), body: buildAttorneyCancelSms(ctx) })
          );
        }),
        attempt(async () => {
          if (!attorneyId) return { status: "skipped", detail: "no attorney" };
          const push = await sendPushToUser(db, { uid: attorneyId, ...buildAttorneyCancelPush(ctx) });
          if (push.error) return { status: "failed", detail: push.error.slice(0, 200) };
          return push.sent > 0
            ? { status: "sent", detail: `${push.sent} device(s)` }
            : { status: "skipped", detail: "no registered devices" };
        }),
        attempt(async () => {
          if (!firmEmail.includes("@")) return { status: "skipped", detail: "no firm email" };
          const { subject, email } = renderFirmCancelEmail(ctx, firmContact);
          return fromSendResult(
            await sendBrandedEmail({ to: firmEmail, subject, email, bcc: OPS_NOTIFY_EMAIL })
          );
        }),
      ]);

    const attorneyResults = {
      attorneyEmail: attorneyEmailResult,
      attorneySms: attorneySmsResult,
      attorneyPush: attorneyPushResult,
    };

    const [opsEmailResult, adminSmsResult] = await Promise.all([
      attempt(async () =>
        fromSendResult(
          await sendOpsEventEmail({
            type: "request_cancelled",
            subject: `Cancelled matched appearance${ctx.urgent ? " (URGENT — hearing within 24h)" : ""} — ${ctx.caseTitle}`,
            lines: [
              ["Request", requestId],
              ["Cancelled by", ctx.cancelledBy],
              ["Firm", ctx.firmName],
              ["Attorney", ctx.attorneyName],
              ["Hearing", ctx.hearingWhen],
              ["Court", [ctx.court, ctx.courtroom].filter(Boolean).join(", ")],
              ["Refund", ctx.refunded ? ctx.refundAmountLabel : "none"],
              ["Cancellation tier", ctx.lateCancel?.tierLabel ?? "full refund"],
              [
                "Attorney late-cancel share",
                ctx.lateCancel
                  ? `${ctx.lateCancel.attorneyShareLabel}${ctx.lateCancel.payoutPending ? " (held: payout setup incomplete)" : " (transferred)"}`
                  : "none",
              ],
              ["Attorney email", label(attorneyEmailResult)],
              ["Attorney SMS", label(attorneySmsResult)],
              ["Attorney push", label(attorneyPushResult)],
              ["Firm email", label(firmEmailResult)],
              ["Link", requestUrl(ctx)],
            ],
          })
        )
      ),
      attempt(async () => {
        if (!ctx.urgent) return { status: "skipped", detail: "not urgent" };
        const phones = adminAlertPhones();
        if (phones.length === 0) return { status: "skipped", detail: "ADMIN_ALERT_PHONE not set" };
        const body = buildAdminCancelSms(ctx, attorneyResults);
        const sends = await Promise.all(
          phones.map((to) => sendSms({ to, body, optOutFooter: false }))
        );
        return sends.some((s) => s.sent) ? { status: "sent" } : fromSendResult(sends[0]);
      }),
    ]);

    const results: CancelNoticeResults = {
      ...attorneyResults,
      firmEmail: firmEmailResult,
      opsEmail: opsEmailResult,
      adminSms: adminSmsResult,
    };

    const failures = Object.entries(results).filter(([, r]) => r.status === "failed");
    await Promise.all(
      failures.map(([channel, r]) =>
        reportError(new Error(`Cancel notice failed (${channel}): ${r.detail ?? ""}`), {
          distinctId: attorneyId || firmId || requestId,
          properties: { requestId, channel, urgent: ctx.urgent, cancelledBy: ctx.cancelledBy },
        })
      )
    );
    if (failures.length > 0) {
      console.warn("Cancel notices with failures:", requestId, failures.map(([c]) => c).join(", "));
    }

    try {
      const patch: Record<string, unknown> = {
        "cancelNotices.completedAt": FieldValue.serverTimestamp(),
        "cancelNotices.urgent": ctx.urgent,
      };
      for (const [channel, r] of Object.entries(results)) {
        patch[`cancelNotices.${channel}`] = r.detail ? `${r.status}: ${r.detail}` : r.status;
      }
      await requestRef.update(patch);
    } catch (error) {
      console.warn("Cancel notice results not recorded:", requestId, error);
    }

    return { notified: true, results };
  } catch (error) {
    console.error("Cancel notices failed:", requestId, error);
    await reportError(error, {
      distinctId: requestId,
      properties: { requestId, stage: "notifyMatchedCancel" },
    });
    return { notified: false, reason: "error" };
  }
}
