import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { FeedbackSurveyForm } from "@/components/feedback/FeedbackSurveyForm";
import { APP_NAME, CONTACT_EMAIL } from "@/lib/constants";
import { buildPageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = buildPageMetadata({
  title: `Feedback Survey | ${APP_NAME}`,
  description:
    "Share feedback on Nevada Appearances — tell us what worked, what didn’t, and how we can improve coverage for hiring firms and appearance attorneys.",
  path: "/feedback",
});

export default function FeedbackPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-bold text-navy-900">Feedback survey</h1>
        <p className="mt-3 text-base leading-relaxed text-navy-600">
          Help us improve Nevada Appearances. This short survey takes about
          a minute. Responses are saved and emailed to{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="underline underline-offset-2"
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>

        <section className="mt-10">
          <h2 className="text-lg font-semibold text-navy-900">Your feedback</h2>
          <p className="mt-2 text-sm text-navy-600">
            Need account or billing help instead? Use{" "}
            <Link href="/contact" className="underline underline-offset-2">
              Contact us
            </Link>
            .
          </p>
          <div className="mt-6">
            <FeedbackSurveyForm />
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
      </main>
      <Footer />
    </>
  );
}
