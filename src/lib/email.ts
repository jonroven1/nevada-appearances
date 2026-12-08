import { CONTACT_EMAIL, OPS_NOTIFY_EMAIL } from "@/lib/constants";
import { withEmailLogoFooter } from "@/lib/email-footer";
import { escapeHtml, type RenderedEmail } from "@/lib/email-layout";
import { formatCurrency, formatDate, formatIsoDateOnly } from "@/lib/utils";

export type JobAlertPayload = {
  to: string;
  attorneyFirstName: string;
  requestId: string;
  county: string;
  court: string;
  hearingType: string;
  hearingDate: Date;
  budgetCents: number;
  isRemote: boolean;
};

export function appUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3001"
  );
}

/** Support / ops mail — always info@, not alerts@. */
export function supportEmailFrom(): string {
  return `Nevada Appearances <${CONTACT_EMAIL}>`;
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

async function sendResendEmail(input: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  from?: string;
  bcc?: string | string[];
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = input.from ?? process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    return { sent: false, skipped: "RESEND_API_KEY or EMAIL_FROM not configured" };
  }

  const bccList = (Array.isArray(input.bcc) ? input.bcc : input.bcc ? [input.bcc] : [])
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email.includes("@") && email !== input.to.trim().toLowerCase());

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        html: withEmailLogoFooter(input.html),
        ...(input.text ? { text: input.text } : {}),
        ...(input.replyTo ? { reply_to: input.replyTo } : {}),
        ...(bccList.length > 0 ? { bcc: bccList } : {}),
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      return { sent: false, error: `Resend ${res.status}: ${body.slice(0, 200)}` };
    }

    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : "Failed to send email",
    };
  }
}

async function sendSupportEmail(input: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  bcc?: string | string[];
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  if (!process.env.RESEND_API_KEY) {
    return { sent: false, skipped: "RESEND_API_KEY not configured" };
  }
  return sendResendEmail({
    ...input,
    from: supportEmailFrom(),
    replyTo: CONTACT_EMAIL,
  });
}

/** Branded transactional mail from info@ (HTML + plain-text fallback). */
export async function sendBrandedEmail(input: {
  to: string;
  subject: string;
  email: RenderedEmail;
  bcc?: string | string[];
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  return sendSupportEmail({
    to: input.to,
    subject: input.subject,
    html: input.email.html,
    text: input.email.text,
    bcc: input.bcc,
  });
}

export async function sendContactFormEmail(input: {
  to: string;
  name: string;
  email: string;
  topic: string;
  message: string;
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  const name = escapeHtml(input.name);
  const email = escapeHtml(input.email);
  const topic = escapeHtml(input.topic);
  const message = escapeHtml(input.message).replace(/\n/g, "<br />");

  return sendResendEmail({
    to: input.to,
    replyTo: input.email,
    subject: `Contact form: ${input.topic} — ${input.name}`,
    html: `
      <p>New message from the Nevada Appearances contact form.</p>
      <ul>
        <li><strong>Name:</strong> ${name}</li>
        <li><strong>Email:</strong> ${email}</li>
        <li><strong>Topic:</strong> ${topic}</li>
      </ul>
      <p><strong>Message:</strong></p>
      <p>${message}</p>
    `,
  });
}

export async function sendFeedbackSurveyEmail(input: {
  to: string;
  roleLabel: string;
  overallRating: number;
  easeOfUseRating: number;
  recommendLabel: string;
  whatWentWell?: string;
  whatToImprove?: string;
  name?: string;
  email?: string;
  allowFollowUp: boolean;
  surveyId: string;
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  const wentWell = input.whatWentWell
    ? escapeHtml(input.whatWentWell).replace(/\n/g, "<br />")
    : "";
  const improve = input.whatToImprove
    ? escapeHtml(input.whatToImprove).replace(/\n/g, "<br />")
    : "";
  const replyTo =
    input.email && input.allowFollowUp ? input.email : undefined;

  return sendResendEmail({
    to: input.to,
    replyTo,
    subject: `Feedback survey: ${input.overallRating}/5 — ${input.roleLabel}`,
    html: `
      <p>New feedback survey from nevadaappearances.com.</p>
      <ul>
        <li><strong>Role:</strong> ${escapeHtml(input.roleLabel)}</li>
        <li><strong>Overall:</strong> ${input.overallRating}/5</li>
        <li><strong>Ease of use:</strong> ${input.easeOfUseRating}/5</li>
        <li><strong>Would recommend:</strong> ${escapeHtml(input.recommendLabel)}</li>
        <li><strong>Name:</strong> ${escapeHtml(input.name || "—")}</li>
        <li><strong>Email:</strong> ${escapeHtml(input.email || "—")}</li>
        <li><strong>OK to follow up:</strong> ${input.allowFollowUp ? "Yes" : "No"}</li>
        <li><strong>Survey ID:</strong> ${escapeHtml(input.surveyId)}</li>
      </ul>
      ${
        wentWell
          ? `<p><strong>What went well:</strong></p><p>${wentWell}</p>`
          : ""
      }
      ${
        improve
          ? `<p><strong>What could be better:</strong></p><p>${improve}</p>`
          : ""
      }
    `,
  });
}

/** Attorney accepted; firm must save a card to complete the match. */
export async function sendFirmPaymentRequiredEmail(input: {
  to: string;
  firmName: string;
  attorneyName: string;
  requestId: string;
  caseLabel: string;
  hearingSummary: string;
  totalCents: number;
  /** When set, card was on file but charge failed (e.g. declined). */
  reason?: "missing_card" | "card_declined";
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  const name = escapeHtml(input.firmName);
  const attorney = escapeHtml(input.attorneyName);
  const caseLabel = escapeHtml(input.caseLabel);
  const hearing = escapeHtml(input.hearingSummary);
  const url = `${appUrl()}/requests/${input.requestId}`;
  const total = escapeHtml(formatCurrency(input.totalCents));
  const declined = input.reason === "card_declined";

  return sendSupportEmail({
    to: input.to,
    subject: declined
      ? `Action needed: payment declined — update card (${caseLabel || "appearance"})`
      : `Action needed: attorney accepted — complete payment (${caseLabel || "appearance"})`,
    html: `
      <p>Hi ${name},</p>
      <p><strong>${attorney}</strong> accepted your appearance request for <strong>${caseLabel}</strong> (${hearing}).</p>
      ${
        declined
          ? `<p>We tried to charge your card on file (${total}) and it was declined. Update your payment method and confirm payment to complete the match. The attorney is held for this job until you do.</p>`
          : `<p>Save a card and confirm payment (${total}) to complete the match. The attorney is held for this job until you do.</p>`
      }
      <p><a href="${url}">${declined ? "Update card and complete payment" : "Complete payment"}</a></p>
      <p>Best regards,<br/>Nevada Appearances<br/>${CONTACT_EMAIL}</p>
    `,
  });
}

export type MatchAttachmentLink = {
  name: string;
  url?: string;
};

function matchDetailsHtml(input: {
  caseNumber?: string;
  caseName?: string;
  caseType?: string;
  hearingType?: string;
  appearanceMode?: string;
  hearingWhen?: string;
  county?: string;
  court?: string;
  department?: string;
  address?: string;
  depositionHours?: number;
  notes?: string;
  attachments?: MatchAttachmentLink[];
  requestId: string;
}): string {
  const row = (label: string, value?: string) => {
    const v = value?.trim();
    if (!v) return "";
    return `<li><strong>${escapeHtml(label)}:</strong> ${escapeHtml(v)}</li>`;
  };

  const caseNumber = input.caseNumber?.trim() || "";
  const caseName = input.caseName?.trim() || "";
  const notes = input.notes?.trim()
    ? escapeHtml(input.notes.trim()).replace(/\n/g, "<br />")
    : "";
  const attachments = input.attachments ?? [];
  const attachmentHtml =
    attachments.length === 0
      ? "<li>None uploaded</li>"
      : attachments
          .map((file) => {
            const name = escapeHtml(file.name);
            return file.url
              ? `<li><a href="${escapeHtml(file.url)}">${name}</a></li>`
              : `<li>${name}</li>`;
          })
          .join("");
  const url = `${appUrl()}/requests/${input.requestId}`;
  const hours =
    typeof input.depositionHours === "number" && input.depositionHours > 0
      ? `${input.depositionHours} hour${input.depositionHours === 1 ? "" : "s"}`
      : "";

  return `
    <p><strong>Case information</strong></p>
    <ul>
      ${row("Case number", caseNumber)}
      ${row("Case name", caseName)}
      ${row("Case type", input.caseType)}
      ${row("Hearing type", input.hearingType)}
      ${row("Appearance", input.appearanceMode)}
      ${row("Date / time", input.hearingWhen)}
      ${row("County", input.county)}
      ${row("Court", input.court)}
      ${row("Department", input.department)}
      ${row("Address", input.address)}
      ${row("Duration", hours)}
    </ul>
    ${notes ? `<p><strong>Instructions from the hiring firm:</strong></p><p>${notes}</p>` : ""}
    <p><strong>Documents:</strong></p>
    <ul>${attachmentHtml}</ul>
    <p><a href="${url}">Open this appearance in Nevada Appearances</a></p>
  `;
}

/** Subject/body label: court case number only — never the Firestore request id. */
export function appearanceCaseLabel(input: {
  caseNumber?: string | null;
  caseName?: string | null;
}): string {
  const number = input.caseNumber?.trim() || "";
  const name = input.caseName?.trim() || "";
  if (number && name) return `${number} — ${name}`;
  if (number) return number;
  if (name) return name;
  return "appearance";
}

/** Payment succeeded — share contacts + case details with both sides. */
export async function sendMatchCompletedFirmEmail(input: {
  to: string;
  firmName: string;
  attorneyName: string;
  attorneyEmail?: string;
  attorneyPhone?: string;
  attorneyBarNumber?: string;
  requestId: string;
  caseNumber?: string;
  caseName?: string;
  caseType?: string;
  hearingType?: string;
  appearanceMode?: string;
  hearingWhen?: string;
  county?: string;
  court?: string;
  department?: string;
  address?: string;
  depositionHours?: number;
  notes?: string;
  attachments?: MatchAttachmentLink[];
  totalChargedLabel: string;
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  const firmName = escapeHtml(input.firmName);
  const attorneyName = escapeHtml(input.attorneyName);
  const caseLabel = appearanceCaseLabel(input);
  const contactRows = [
    `<li><strong>Name:</strong> ${attorneyName}</li>`,
    input.attorneyEmail
      ? `<li><strong>Email:</strong> <a href="mailto:${escapeHtml(input.attorneyEmail)}">${escapeHtml(input.attorneyEmail)}</a></li>`
      : "",
    input.attorneyPhone
      ? `<li><strong>Phone:</strong> ${escapeHtml(input.attorneyPhone)}</li>`
      : "",
    input.attorneyBarNumber
      ? `<li><strong>State Bar #:</strong> ${escapeHtml(input.attorneyBarNumber)}</li>`
      : "",
  ]
    .filter(Boolean)
    .join("");

  return sendSupportEmail({
    to: input.to,
    bcc: OPS_NOTIFY_EMAIL,
    subject: `Matched: ${caseLabel} — contact your appearance attorney`,
    html: `
      <p>Hi ${firmName},</p>
      <p>Your appearance request is matched. Payment of <strong>${escapeHtml(input.totalChargedLabel)}</strong> succeeded.</p>
      <p><strong>Appearance attorney contact</strong></p>
      <ul>${contactRows}</ul>
      ${matchDetailsHtml(input)}
      <p>Best regards,<br/>Nevada Appearances<br/>${CONTACT_EMAIL}</p>
    `,
  });
}

export async function sendMatchCompletedAttorneyEmail(input: {
  to: string;
  attorneyName: string;
  firmName: string;
  firmContactName: string;
  firmEmail?: string;
  firmPhone?: string;
  requestId: string;
  caseNumber?: string;
  caseName?: string;
  caseType?: string;
  hearingType?: string;
  appearanceMode?: string;
  hearingWhen?: string;
  county?: string;
  court?: string;
  department?: string;
  address?: string;
  depositionHours?: number;
  notes?: string;
  attachments?: MatchAttachmentLink[];
  payoutLabel: string;
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  const attorneyFirst =
    escapeHtml(input.attorneyName.split(/\s+/)[0] || "counsel");
  const firmName = escapeHtml(input.firmName);
  const firmContact = escapeHtml(input.firmContactName);
  const caseLabel = appearanceCaseLabel(input);
  const contactRows = [
    `<li><strong>Firm:</strong> ${firmName}</li>`,
    `<li><strong>Contact:</strong> ${firmContact}</li>`,
    input.firmEmail
      ? `<li><strong>Email:</strong> <a href="mailto:${escapeHtml(input.firmEmail)}">${escapeHtml(input.firmEmail)}</a></li>`
      : "",
    input.firmPhone
      ? `<li><strong>Phone:</strong> ${escapeHtml(input.firmPhone)}</li>`
      : "",
  ]
    .filter(Boolean)
    .join("");

  return sendSupportEmail({
    to: input.to,
    bcc: OPS_NOTIFY_EMAIL,
    subject: `You're matched: ${caseLabel} — hiring firm contact`,
    html: `
      <p>Hi ${attorneyFirst},</p>
      <p>You're matched on this appearance. Your payout is <strong>${escapeHtml(input.payoutLabel)}</strong> (100% of the posted fee). The firm has paid and the fee is held until you appear and submit your appearance report on the request page — then it releases to your Stripe account.</p>
      <p><strong>Hiring firm contact</strong></p>
      <ul>${contactRows}</ul>
      ${matchDetailsHtml(input)}
      <p>Thank you,<br/>Nevada Appearances<br/>${CONTACT_EMAIL}</p>
    `,
  });
}

export async function sendMatchedCancelFirmEmail(input: {
  to: string;
  firmName: string;
  caseLabel: string;
  hearingSummary: string;
  refundAmountLabel: string;
  refunded: boolean;
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  const name = escapeHtml(input.firmName);
  const caseLabel = escapeHtml(input.caseLabel);
  const hearing = escapeHtml(input.hearingSummary);
  const refundLine = input.refunded
    ? `<p>A full refund of <strong>${escapeHtml(input.refundAmountLabel)}</strong> has been processed to your original payment method. Please allow a few business days for it to appear on your statement.</p>`
    : `<p>There was no successful charge to refund for this request.</p>`;

  return sendSupportEmail({
    to: input.to,
    subject: `Nevada Appearances — request cancelled${input.caseLabel ? ` (${input.caseLabel.split(" — ")[0]})` : ""}`,
    html: `
      <p>Hi ${name},</p>
      <p>We've cancelled your appearance request for <strong>${caseLabel}</strong> (${hearing}).</p>
      ${refundLine}
      <p>If you need coverage again, you can submit a new request anytime.</p>
      <p>Best regards,<br/>Nevada Appearances<br/>${CONTACT_EMAIL}</p>
    `,
  });
}

/** Attorney submitted the post-appearance report — firm can review or flag. */
export async function sendAppearanceReportSubmittedFirmEmail(input: {
  to: string;
  firmName: string;
  attorneyName: string;
  requestId: string;
  caseNumber?: string;
  caseName?: string;
  outcome: string;
  nextHearingDate: string | null;
  notes: string;
  attachmentCount: number;
  releaseAtLabel: string;
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  const caseLabel = appearanceCaseLabel(input);
  const url = `${appUrl()}/requests/${input.requestId}`;
  const multiline = (value: string) => escapeHtml(value).replace(/\n/g, "<br/>");

  return sendSupportEmail({
    to: input.to,
    bcc: OPS_NOTIFY_EMAIL,
    subject: `Appearance report: ${caseLabel}`,
    html: `
      <p>Hi ${escapeHtml(input.firmName)},</p>
      <p>${escapeHtml(input.attorneyName)} confirmed they appeared and submitted the appearance report for <strong>${escapeHtml(caseLabel)}</strong>.</p>
      <p><strong>Outcome / minute order</strong><br/>${multiline(input.outcome)}</p>
      <p><strong>Next hearing</strong><br/>${input.nextHearingDate ? escapeHtml(formatIsoDateOnly(input.nextHearingDate)) : "None set"}</p>
      <p><strong>Notes</strong><br/>${multiline(input.notes)}</p>
      ${input.attachmentCount > 0 ? `<p>${input.attachmentCount} attachment${input.attachmentCount === 1 ? "" : "s"} — view on the request page.</p>` : ""}
      <p>You have 48 hours to review it. The attorney's fee releases automatically on <strong>${escapeHtml(input.releaseAtLabel)}</strong> unless you flag a no-show or dispute on the request page before then. A flag freezes the payout until a Nevada Appearances admin reviews it — nothing is released or refunded automatically.</p>
      <p><a href="${url}">Review the appearance report</a></p>
      <p>Best regards,<br/>Nevada Appearances<br/>${CONTACT_EMAIL}</p>
    `,
  });
}

/** Attorney hasn't filed the appearance report (24h / 72h after the hearing). */
export async function sendReportReminderAttorneyEmail(input: {
  to: string;
  attorneyName: string;
  requestId: string;
  caseNumber?: string;
  caseName?: string;
  hearingWhen: string;
  payoutLabel: string;
  final: boolean;
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  const caseLabel = appearanceCaseLabel(input);
  const first = escapeHtml(input.attorneyName.split(/\s+/)[0] || "counsel");
  const url = `${appUrl()}/requests/${input.requestId}`;
  const body = input.final
    ? `<p>We still don't have your appearance report for <strong>${escapeHtml(caseLabel)}</strong> (${escapeHtml(input.hearingWhen)}). Because it wasn't filed within 72 hours of the appearance, this booking has moved to admin review and your <strong>${escapeHtml(input.payoutLabel)}</strong> payout stays on hold until an admin decides.</p>
      <p>Please submit the report now — it's the fastest way to get the review resolved.</p>`
    : `<p>Your appearance report for <strong>${escapeHtml(caseLabel)}</strong> (${escapeHtml(input.hearingWhen)}) hasn't been submitted yet. Your <strong>${escapeHtml(input.payoutLabel)}</strong> payout is held until you file it, then releases automatically 48 hours later unless the firm flags an issue.</p>
      <p>Reports not filed within 72 hours of the appearance go to admin review.</p>`;

  return sendSupportEmail({
    to: input.to,
    subject: input.final
      ? `Final reminder: appearance report overdue — ${caseLabel}`
      : `Reminder: submit your appearance report — ${caseLabel}`,
    html: `
      <p>Hi ${first},</p>
      ${body}
      <p><a href="${url}">Submit the appearance report</a></p>
      <p>Thank you,<br/>Nevada Appearances<br/>${CONTACT_EMAIL}</p>
    `,
  });
}

/** Admin decided a frozen booking with a full refund to the firm. */
export async function sendPayoutRefundedAttorneyEmail(input: {
  to: string;
  attorneyName: string;
  requestId: string;
  caseNumber?: string;
  caseName?: string;
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  const caseLabel = appearanceCaseLabel(input);
  const first = escapeHtml(input.attorneyName.split(/\s+/)[0] || "counsel");
  return sendSupportEmail({
    to: input.to,
    bcc: OPS_NOTIFY_EMAIL,
    subject: `Admin decision: ${caseLabel} refunded`,
    html: `
      <p>Hi ${first},</p>
      <p>After review, a Nevada Appearances administrator refunded the hiring firm in full for <strong>${escapeHtml(caseLabel)}</strong>. No payout will be made for this appearance.</p>
      <p>If you believe this is wrong, reply to this email with any supporting documents.</p>
      <p>Thank you,<br/>Nevada Appearances<br/>${CONTACT_EMAIL}</p>
    `,
  });
}

/** Firm/admin flagged a no-show or dispute — let the attorney know payout is on hold. */
export async function sendPayoutDisputedAttorneyEmail(input: {
  to: string;
  attorneyName: string;
  requestId: string;
  caseNumber?: string;
  caseName?: string;
  disputeLabel: string;
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  const caseLabel = appearanceCaseLabel(input);
  const first = escapeHtml(input.attorneyName.split(/\s+/)[0] || "counsel");
  return sendSupportEmail({
    to: input.to,
    bcc: OPS_NOTIFY_EMAIL,
    subject: `Payout on hold for review: ${caseLabel}`,
    html: `
      <p>Hi ${first},</p>
      <p>The hiring firm flagged <strong>${escapeHtml(caseLabel)}</strong> (${escapeHtml(input.disputeLabel.toLowerCase())}). Your payout is frozen until a Nevada Appearances admin reviews it and decides.</p>
      <p>If you appeared, make sure your appearance report is submitted and reply to this email with anything that helps (minute order, check-in confirmation, etc.).</p>
      <p><a href="${appUrl()}/requests/${input.requestId}">Open the appearance</a></p>
      <p>Thank you,<br/>Nevada Appearances<br/>${CONTACT_EMAIL}</p>
    `,
  });
}

export type OpsEventType =
  | "appearance_created"
  | "user_signup"
  | "payment_made"
  | "notification_sent"
  | "appearance_report"
  | "payout_dispute"
  | "payout_admin_review"
  | "payout_released"
  | "request_cancelled";

/** Ops notice to info@nevadaappearances.com. Fire-and-forget safe. */
export async function sendOpsEventEmail(input: {
  type: OpsEventType;
  subject: string;
  lines: Array<[string, string | number | boolean | null | undefined]>;
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  const rows = input.lines
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(
      ([label, value]) =>
        `<li><strong>${escapeHtml(label)}:</strong> ${escapeHtml(String(value))}</li>`
    )
    .join("");

  return sendResendEmail({
    to: OPS_NOTIFY_EMAIL,
    subject: input.subject,
    html: `
      <p>Nevada Appearances ops event: <strong>${escapeHtml(input.type)}</strong></p>
      <ul>${rows}</ul>
    `,
  });
}

/** Send a single job-alert email via Resend. No-ops when env is unset. */
export async function sendJobAlertEmail(
  payload: JobAlertPayload
): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  const mode = payload.isRemote ? "Remote" : "In person";
  const url = `${appUrl()}/requests/${payload.requestId}`;
  const subject = `Open appearance: ${payload.county} — ${payload.hearingType}`;
  const html = `
    <p>Hi ${escapeHtml(payload.attorneyFirstName || "counsel")},</p>
    <p>A new appearance request matches your coverage counties:</p>
    <ul>
      <li><strong>County:</strong> ${escapeHtml(payload.county)}</li>
      <li><strong>Court:</strong> ${escapeHtml(payload.court)}</li>
      <li><strong>Type:</strong> ${escapeHtml(payload.hearingType)} (${mode})</li>
      <li><strong>Hearing:</strong> ${formatDate(payload.hearingDate)}</li>
      <li><strong>Your payout:</strong> ${formatCurrency(payload.budgetCents)}</li>
    </ul>
    <p><a href="${url}">View and accept the request</a></p>
    <p style="color:#666;font-size:12px;">You received this because you joined Nevada Appearances as appearance counsel and selected this county. Manage counties on your profile.</p>
  `;

  return sendResendEmail({
    to: payload.to,
    subject,
    html,
  });
}

export type ApprovalOpenJob = {
  requestId: string;
  county: string;
  court: string;
  hearingType: string;
  hearingDate: Date;
  budgetCents: number;
  isRemote: boolean;
};

/**
 * After admin approval: send open requests in the attorney's counties with
 * one-tap accept links. Call after the approval notice when jobs exist.
 */
export async function sendApprovalOpenJobsEmail(input: {
  to: string;
  firstName: string;
  jobs: ApprovalOpenJob[];
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  const name = input.firstName || "counsel";
  const jobs = input.jobs.slice(0, 8);
  if (jobs.length === 0) {
    return { sent: false, skipped: "No open jobs to include" };
  }

  const items = jobs
    .map((job) => {
      const mode = job.isRemote ? "Remote" : "In person";
      const url = `${appUrl()}/requests/${job.requestId}`;
      return `
        <li style="margin-bottom:12px;">
          <strong>${escapeHtml(job.court)}</strong> — ${escapeHtml(job.county)} County<br/>
          ${escapeHtml(job.hearingType)} (${mode}) · ${formatDate(job.hearingDate)} ·
          ${formatCurrency(job.budgetCents)}<br/>
          <a href="${url}">Accept this request</a>
        </li>`;
    })
    .join("");

  return sendResendEmail({
    to: input.to,
    subject: `You're approved — ${jobs.length} open request${jobs.length === 1 ? "" : "s"} in your counties`,
    html: `
      <p>Hi ${escapeHtml(name)},</p>
      <p>Your account is approved. These open appearances match your coverage counties — accept one to start earning (connect payouts when you accept, about 3 minutes):</p>
      <ul>${items}</ul>
      <p><a href="${appUrl()}/dashboard">See all open requests on your dashboard</a></p>
    `,
  });
}
