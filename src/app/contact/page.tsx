import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ContactForm } from "@/components/contact/ContactForm";
import { FaqList } from "@/components/marketing/SeoPrimitives";
import { JsonLd } from "@/components/seo/JsonLd";
import { APP_NAME, CONTACT_EMAIL, PLATFORM_FEE_CENTS } from "@/lib/constants";
import {
  breadcrumbJsonLd,
  contactPageJsonLd,
  faqPageJsonLd,
} from "@/lib/seo/jsonld";
import { absoluteUrl, buildPageMetadata } from "@/lib/seo/site";
import { formatCurrency } from "@/lib/utils";

const DESCRIPTION =
  "Contact Nevada Appearances about hiring an appearance attorney, joining as appearance counsel, billing, refunds, or account support. Email info@nevadaappearances.com or use the form.";

export const metadata: Metadata = buildPageMetadata({
  title: `Contact Us | ${APP_NAME}`,
  description: DESCRIPTION,
  path: "/contact",
});

const bookingFee = formatCurrency(PLATFORM_FEE_CENTS);

const CONTACT_FAQS = [
  {
    question: "How fast will I hear back?",
    answer:
      "We typically reply within one business day (Pacific Time). If your hearing is today or tomorrow, post the request first — attorneys are notified as soon as it is live — and then message us with the request details.",
  },
  {
    question: "How do I hire an appearance attorney?",
    answer:
      "Create a hiring account and post the hearing or deposition: court, department, date and time (Pacific Time), hearing type, instructions, and the fee you are offering. Nevada-licensed appearance attorneys who cover that county are notified. Your card is saved but charged only when an attorney accepts.",
  },
  {
    question: "What does it cost?",
    answer: `You set the attorney's fee. When an attorney accepts, you pay that fee plus a flat ${bookingFee} booking fee and card processing. Nothing is charged if no one accepts.`,
  },
  {
    question: "Can I cancel after an attorney accepts?",
    answer:
      "Yes, until the hearing or deposition starts. You get a full refund if you cancel more than 48 hours before the start time, or within 2 hours of acceptance when the start is more than 24 hours away. Cancel 24 to 48 hours before and the attorney receives 25% of the appearance fee; under 24 hours, 50%. In those late cases you are refunded the rest of the fee and the card processing on it, and the matched booking fee is kept. You see the exact refund before you confirm. After the start time, self-serve cancellation is not available. See Section 4.3 of the Terms of Service.",
  },
  {
    question: "Who can join as an appearance attorney?",
    answer:
      "Attorneys with an active State Bar of Nevada number in good standing. You keep 100% of the posted fee and are paid through Stripe after you appear and submit the appearance report.",
  },
  {
    question: "Are you a law firm or lawyer referral service?",
    answer:
      "No. Nevada Appearances is a marketplace where law firms and attorneys hire Nevada-licensed appearance counsel. We do not give legal advice or refer members of the public to lawyers.",
  },
];

export default function ContactPage() {
  return (
    <>
      <JsonLd data={contactPageJsonLd({ path: "/contact", description: DESCRIPTION })} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ])}
      />
      <JsonLd data={faqPageJsonLd(CONTACT_FAQS, absoluteUrl("/contact"))} />
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-bold text-navy-900">Contact us</h1>
        <p className="mt-3 text-base leading-relaxed text-navy-600">
          Questions about coverage, joining the network, billing, or your
          account? Send a message below — we typically reply within one business
          day (Pacific Time). You can also email{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="underline underline-offset-2"
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>

        <section className="mt-8 rounded-lg border border-gold-500/40 bg-gold-500/5 p-5">
          <h2 className="text-base font-semibold text-navy-900">
            Need coverage for a hearing soon?
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-navy-700">
            Don&apos;t wait on a reply — posting the request is the fastest way
            to reach appearance attorneys.{" "}
            <Link href="/signup?role=firm" className="font-medium underline underline-offset-2">
              Post an appearance request
            </Link>{" "}
            or read about{" "}
            <Link
              href="/last-minute-appearance-attorney"
              className="font-medium underline underline-offset-2"
            >
              same-day coverage
            </Link>
            .
          </p>
        </section>

        <section className="mt-10">
          <h2 className="text-lg font-semibold text-navy-900">Send a message</h2>
          <p className="mt-2 text-sm text-navy-600">
            Messages are saved on our end and emailed to{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="underline underline-offset-2"
            >
              {CONTACT_EMAIL}
            </a>
            . To help us answer in one reply, include:
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-navy-700">
            <li>The email address on your account and whether you hire or appear.</li>
            <li>
              For a specific request: the court, department, and hearing date
              and time (Pacific Time).
            </li>
            <li>For billing questions: the charge date and amount.</li>
            <li>For attorneys: your State Bar of Nevada number.</li>
          </ul>
          <div className="mt-6">
            <ContactForm />
          </div>
          <p className="mt-4 text-xs leading-relaxed text-navy-500">
            This site is protected by reCAPTCHA and the Google{" "}
            <a
              href="https://policies.google.com/privacy"
              className="underline underline-offset-2"
              target="_blank"
              rel="noopener noreferrer"
            >
              Privacy Policy
            </a>{" "}
            and{" "}
            <a
              href="https://policies.google.com/terms"
              className="underline underline-offset-2"
              target="_blank"
              rel="noopener noreferrer"
            >
              Terms of Service
            </a>{" "}
            apply.
          </p>
        </section>

        <div className="mt-12 space-y-8 border-t border-navy-100 pt-10 text-sm leading-relaxed text-navy-800">
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              Hiring firms
            </h2>
            <p>
              Need help posting a request, payments, or matching? Choose{" "}
              <span className="font-medium">Hiring firm support</span> in the
              form above, or{" "}
              <Link href="/signup?role=firm" className="underline underline-offset-2">
                create a hiring account
              </Link>
              . See{" "}
              <Link
                href="/appearance-attorney-pricing"
                className="underline underline-offset-2"
              >
                pricing
              </Link>
              ,{" "}
              <Link
                href="/court-appearance-coverage"
                className="underline underline-offset-2"
              >
                how court appearance coverage works
              </Link>
              , and{" "}
              <Link href="/deposition-coverage" className="underline underline-offset-2">
                deposition coverage
              </Link>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              Appearance attorneys
            </h2>
            <p>
              Questions about verification, payouts, or county alerts? Choose{" "}
              <span className="font-medium">Appearance attorney support</span>,
              or{" "}
              <Link
                href="/signup?role=attorney"
                className="underline underline-offset-2"
              >
                join as appearance counsel
              </Link>
              . Browse{" "}
              <Link
                href="/appearance-attorney-jobs"
                className="underline underline-offset-2"
              >
                open appearance attorney jobs
              </Link>{" "}
              and{" "}
              <Link
                href="/how-much-do-appearance-attorneys-make"
                className="underline underline-offset-2"
              >
                typical rates
              </Link>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              Courthouse questions
            </h2>
            <p>
              We can&apos;t answer questions about your case or a court&apos;s
              procedures — contact the court directly. Our free{" "}
              <Link href="/courtroom-directory" className="underline underline-offset-2">
                courtroom directory
              </Link>{" "}
              links each court&apos;s official remote-appearance instructions,
              and our courthouse guides list hours, parking, and departments
              from official sources.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">Legal</h2>
            <p>
              Arbitration notices and formal legal correspondence under our{" "}
              <Link href="/terms" className="underline underline-offset-2">
                Terms of Service
              </Link>{" "}
              should use topic{" "}
              <span className="font-medium">Legal / formal notice</span> or go to{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="underline underline-offset-2"
              >
                {CONTACT_EMAIL}
              </a>
              . See our{" "}
              <Link href="/privacy" className="underline underline-offset-2">
                Privacy Policy
              </Link>
              .
            </p>
          </section>
        </div>

        <section className="mt-12 border-t border-navy-100 pt-10">
          <h2 className="text-lg font-semibold text-navy-900">Quick answers</h2>
          <div className="mt-6">
            <FaqList faqs={CONTACT_FAQS} />
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
