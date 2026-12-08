import { APP_NAME } from "@/lib/constants";
import { appUrl } from "@/lib/email";
import { sendSms, toE164Us } from "@/lib/sms";

export type AdminAttorneyAlertInput = {
  name: string;
  barNumber: string;
  counties: string[];
  /** What the admin needs to do (shown after NEEDS REVIEW). */
  reason: string;
};

/** Phones from ADMIN_ALERT_PHONE (comma-separated), normalized to E.164. */
export function adminAlertPhones(): string[] {
  return (process.env.ADMIN_ALERT_PHONE ?? "")
    .split(",")
    .map((p) => toE164Us(p.trim()))
    .filter((p): p is string => Boolean(p));
}

function countiesLabel(counties: string[]): string {
  if (counties.length === 0) return "none listed";
  if (counties.length <= 4) return counties.join(", ");
  return `${counties.slice(0, 4).join(", ")} +${counties.length - 4} more`;
}

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function buildAdminAttorneyAlertBody(input: AdminAttorneyAlertInput): string {
  const who = `${input.name || "Unknown"} (Bar #${input.barNumber || "?"})`;
  const counties = `Counties: ${countiesLabel(input.counties)}.`;
  const status = `NEEDS REVIEW: ${clip(input.reason, 160)}`;
  const link = `Review: ${appUrl()}/admin#attorney-verification`;
  return `${APP_NAME} admin: New appearance attorney signup: ${who}. ${counties} ${status} ${link}`;
}

/**
 * Text the owner about a new attorney signup awaiting manual review.
 * No-op when ADMIN_ALERT_PHONE or Twilio is unset; never throws.
 */
export async function sendAdminAttorneyAlert(
  input: AdminAttorneyAlertInput
): Promise<{ sent: boolean; skipped?: string }> {
  const phones = adminAlertPhones();
  if (phones.length === 0) {
    return { sent: false, skipped: "ADMIN_ALERT_PHONE not set" };
  }

  const body = buildAdminAttorneyAlertBody(input);
  let sent = false;
  let skipped: string | undefined;
  for (const to of phones) {
    try {
      const result = await sendSms({ to, body, optOutFooter: false });
      if (result.sent) {
        sent = true;
      } else {
        skipped = result.skipped ?? result.error;
        console.warn(
          `Admin alert SMS not sent to ***${to.slice(-4)}: ${skipped ?? "unknown"}`
        );
      }
    } catch (err) {
      console.warn("Admin alert SMS failed:", err instanceof Error ? err.message : err);
    }
  }
  return sent ? { sent } : { sent, skipped };
}
