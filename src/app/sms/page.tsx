import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { SmsOptInFormMock } from "@/components/sms/SmsOptInFormMock";
import { APP_NAME, CONTACT_EMAIL } from "@/lib/constants";
import { SMS_CONSENT_LABEL_PLAIN, SMS_CONSENT_VERSION } from "@/lib/sms-consent";
import { buildPageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = buildPageMetadata({
  title: `SMS Terms & Job Alert Texts | ${APP_NAME}`,
  description:
    "Nevada Appearances Job Alerts — how attorneys opt in and out of transactional SMS about appearance requests, approval, and booking updates.",
  path: "/sms",
});

export default function SmsTermsPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-bold text-navy-900">
          SMS Terms — Nevada Appearances Job Alerts
        </h1>
        <p className="mt-2 text-sm text-navy-500">
          Program documentation for Twilio toll-free verification and carrier
          compliance. Last updated: December 2, 2026.
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-navy-800">
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">Program name</h2>
            <p>Nevada Appearances Job Alerts</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">Description</h2>
            <p>
              Transactional text messages to registered attorneys about new court
              appearance requests in their counties, account approval, and booking
              updates. These are service messages only — not marketing or
              promotional texts.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">How to opt in</h2>
            <p>
              Attorneys check an optional SMS consent box at signup (attorney
              onboarding) or later in account settings. The checkbox is{" "}
              <strong>unchecked by default</strong>. Consent is not required to
              use the service.
            </p>
            <p className="font-medium text-navy-900">Exact checkbox text:</p>
            <blockquote className="rounded-lg border border-navy-200 bg-navy-50/60 p-4 text-navy-800">
              {SMS_CONSENT_LABEL_PLAIN}
            </blockquote>
            <p className="text-xs text-navy-500">
              Consent text version: {SMS_CONSENT_VERSION}
            </p>

            <p className="mt-4 font-medium text-navy-900">
              Signup form (checkbox unchecked):
            </p>
            <div className="overflow-hidden rounded-lg border border-navy-200 bg-white shadow-sm">
              <Image
                src="/sms-optin-screenshot.png"
                alt="Attorney signup form showing the mobile phone field and unchecked SMS consent checkbox"
                width={1254}
                height={1348}
                className="h-auto w-full"
                priority
              />
            </div>

            <div className="mt-4">
              <SmsOptInFormMock />
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              Message frequency
            </h2>
            <p>
              Message frequency varies with job volume in the counties you cover.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              Message &amp; data rates
            </h2>
            <p>Msg &amp; data rates may apply.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">How to opt out</h2>
            <p>
              Reply <strong>STOP</strong> to any text at any time, or turn off
              text alerts in account settings (Profile). After opting out you will
              not receive further job-alert texts unless you opt in again (settings
              or by replying START).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">Help</h2>
            <p>
              Reply <strong>HELP</strong> to any text, or email{" "}
              <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
                {CONTACT_EMAIL}
              </a>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">Carriers</h2>
            <p>
              Carriers are not liable for delayed or undelivered messages.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">Privacy</h2>
            <p>
              Mobile numbers and opt-in consent are not shared with or sold to
              third parties or affiliates for marketing purposes. See our{" "}
              <Link href="/privacy" className="underline">
                Privacy Policy
              </Link>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              Sample message
            </h2>
            <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-navy-200 bg-navy-50/60 p-4 font-sans text-sm text-navy-800">
              {`Nevada Appearances: New appearance request in Clark County - Status check on 12/15, $150 fee. View: https://nevadaappearances.com/requests/abc123 Reply STOP to opt out.`}
            </pre>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">Business</h2>
            <p>
              {APP_NAME} (Jonathan Roven)
              <br />
              <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
                {CONTACT_EMAIL}
              </a>
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
