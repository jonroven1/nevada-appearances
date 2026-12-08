import type { Metadata } from "next";
import { SmsOptInFormMock } from "@/components/sms/SmsOptInFormMock";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/** Minimal page used to capture the opt-in screenshot for toll-free verification. */
export default function SmsOptInPreviewPage() {
  return (
    <main className="mx-auto max-w-lg bg-white px-6 py-10">
      <h1 className="text-xl font-bold text-navy-900">Attorney signup</h1>
      <p className="mt-1 text-sm text-navy-600">
        Phone and SMS consent (unchecked by default)
      </p>
      <div className="mt-6" data-testid="sms-optin-mock">
        <SmsOptInFormMock />
      </div>
    </main>
  );
}
