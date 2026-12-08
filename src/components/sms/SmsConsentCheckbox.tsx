"use client";

import Link from "next/link";

type SmsConsentCheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
  /** When true, checkbox is non-interactive (e.g. /sms documentation mock). */
  readOnly?: boolean;
};

/**
 * Attorney SMS opt-in — unchecked by default at call sites.
 * Label copy must stay in sync with SMS_CONSENT_LABEL_PLAIN / SMS_CONSENT_VERSION.
 */
export function SmsConsentCheckbox({
  checked,
  onChange,
  id = "smsAlertsConsent",
  readOnly = false,
}: SmsConsentCheckboxProps) {
  return (
    <label
      htmlFor={readOnly ? undefined : id}
      className="flex items-start gap-2 text-sm text-navy-700"
    >
      <input
        id={readOnly ? undefined : id}
        type="checkbox"
        className="mt-1 shrink-0"
        checked={checked}
        disabled={readOnly}
        onChange={
          readOnly ? undefined : (e) => onChange(e.target.checked)
        }
        aria-readonly={readOnly || undefined}
      />
      <span>
        Text me appearance job alerts. I agree to receive recurring automated
        text messages from Nevada Appearances at the mobile number provided
        about new appearance requests, account approval, and booking updates.
        Consent is not a condition of using the service. Msg frequency varies.
        Msg &amp; data rates may apply. Reply STOP to opt out, HELP for help.
        See our{" "}
        <Link href="/sms" className="underline" target="_blank">
          SMS Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline" target="_blank">
          Privacy Policy
        </Link>
        .
      </span>
    </label>
  );
}
