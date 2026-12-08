/**
 * Shared SMS opt-in copy and version for Twilio toll-free verification proof.
 * Keep checkbox label identical across onboarding, settings, and /sms.
 */

export const SMS_CONSENT_VERSION = "v1-2026-12";

/** Exact checkbox label text (plain; UI may wrap links around SMS Terms / Privacy). */
export const SMS_CONSENT_LABEL_PLAIN =
  "Text me appearance job alerts. I agree to receive recurring automated text messages from Nevada Appearances at the mobile number provided about new appearance requests, account approval, and booking updates. Consent is not a condition of using the service. Msg frequency varies. Msg & data rates may apply. Reply STOP to opt out, HELP for help. See our SMS Terms and Privacy Policy.";

export const SMS_OPT_IN_CONFIRMATION_BODY =
  "Nevada Appearances: You're subscribed to appearance job alerts. Msg frequency varies. Msg & data rates may apply. Reply HELP for help, STOP to opt out.";

export const SMS_HELP_REPLY_BODY =
  "Nevada Appearances: Appearance job alerts for registered attorneys. Help: info@nevadaappearances.com. Msg & data rates may apply. Reply STOP to opt out.";

export const SMS_STOP_KEYWORDS = [
  "STOP",
  "STOPALL",
  "UNSUBSCRIBE",
  "CANCEL",
  "END",
  "QUIT",
] as const;

export const SMS_START_KEYWORDS = ["START", "UNSTOP"] as const;

export const SMS_HELP_KEYWORDS = ["HELP", "INFO"] as const;

export type SmsConsentSource =
  | "signup_web_form"
  | "settings"
  | "keyword_start";

/** True only for explicit opt-in. Missing/undefined must not receive texts. */
export function isSmsOptedIn(
  smsAlertsEnabled: boolean | null | undefined
): boolean {
  return smsAlertsEnabled === true;
}

export function normalizeInboundKeyword(body: string): string {
  return body.trim().toUpperCase().replace(/[^\w]/g, "");
}
