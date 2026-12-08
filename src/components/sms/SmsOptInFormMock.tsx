"use client";

import { SmsConsentCheckbox } from "@/components/sms/SmsConsentCheckbox";

/** Static mock of the attorney signup phone + SMS consent control (unchecked). */
export function SmsOptInFormMock() {
  return (
    <div className="rounded-lg border border-dashed border-navy-300 bg-white p-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-navy-500">
        Live form control (unchecked)
      </p>
      <div className="mb-3">
        <label
          className="mb-1 block text-sm font-medium text-navy-900"
          htmlFor="sms-demo-phone"
        >
          Mobile phone number
        </label>
        <input
          id="sms-demo-phone"
          type="tel"
          readOnly
          value="5551234567"
          className="w-full rounded-md border border-navy-200 px-3 py-2 text-sm text-navy-700"
        />
      </div>
      <SmsConsentCheckbox checked={false} onChange={() => {}} readOnly />
    </div>
  );
}
