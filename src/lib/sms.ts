import twilio from "twilio";
import { formatCurrency, formatDate } from "@/lib/utils";
import { SMS_OPT_IN_CONFIRMATION_BODY } from "@/lib/sms-consent";

function appUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3001"
  );
}

export function isSmsConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      (process.env.TWILIO_MESSAGING_SERVICE_SID ||
        process.env.TWILIO_FROM_NUMBER)
  );
}

/** Normalize common US phone inputs to E.164. Returns null if unusable. */
export function toE164Us(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  // Stored form is 10 digits; also accept +1 / 1-prefixed input.
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  if (raw.trim().startsWith("+") && digits.length >= 11) return `+${digits}`;
  return null;
}

function withOptOutFooter(body: string): string {
  const trimmed = body.trim();
  if (/STOP to opt out\.?$/i.test(trimmed)) return trimmed;
  return `${trimmed} Reply STOP to opt out.`;
}

export async function sendSms(input: {
  to: string;
  body: string;
  /** Owner/ops alerts are not consumer messages and skip the STOP footer. */
  optOutFooter?: boolean;
}): Promise<{ sent: boolean; skipped?: string; error?: string; sid?: string }> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID;
  const from = process.env.TWILIO_FROM_NUMBER;

  if (!accountSid || !authToken || (!messagingServiceSid && !from)) {
    return {
      sent: false,
      skipped: "Twilio not configured (TWILIO_ACCOUNT_SID / AUTH_TOKEN / sender)",
    };
  }

  const to = toE164Us(input.to);
  if (!to) {
    return { sent: false, skipped: "Invalid phone number" };
  }

  const body =
    input.optOutFooter === false ? input.body.trim() : withOptOutFooter(input.body);

  try {
    const client = twilio(accountSid, authToken);
    const message = await client.messages.create({
      to,
      body,
      ...(messagingServiceSid
        ? { messagingServiceSid }
        : { from: from as string }),
    });
    return { sent: true, sid: message.sid };
  } catch (error) {
    return {
      sent: false,
      error: error instanceof Error ? error.message : "SMS send failed",
    };
  }
}

export async function sendJobAlertSms(input: {
  to: string;
  county: string;
  hearingType: string;
  hearingDate: Date;
  budgetCents: number;
  requestId: string;
}): Promise<{ sent: boolean; skipped?: string; error?: string; sid?: string }> {
  const url = `${appUrl()}/requests/${input.requestId}`;
  const body = `Nevada Appearances: New appearance request in ${input.county} - ${input.hearingType} on ${formatDate(input.hearingDate)}, ${formatCurrency(input.budgetCents)} fee. View: ${url}`;
  return sendSms({ to: input.to, body });
}

export async function sendApprovalOpenJobsSms(input: {
  to: string;
  jobCount: number;
  firstRequestId: string;
}): Promise<{ sent: boolean; skipped?: string; error?: string; sid?: string }> {
  const url = `${appUrl()}/requests/${input.firstRequestId}`;
  const n = input.jobCount;
  const body =
    n === 1
      ? `Nevada Appearances: You're approved. 1 open request in your counties — view: ${url}`
      : `Nevada Appearances: You're approved. ${n} open requests in your counties — view: ${url}`;
  return sendSms({ to: input.to, body });
}

/** Sent once when an attorney newly opts in to SMS alerts. */
export async function sendOptInConfirmationSms(input: {
  to: string;
}): Promise<{ sent: boolean; skipped?: string; error?: string; sid?: string }> {
  return sendSms({ to: input.to, body: SMS_OPT_IN_CONFIRMATION_BODY });
}
