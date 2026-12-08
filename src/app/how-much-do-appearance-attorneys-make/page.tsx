import type { Metadata } from "next";
import Link from "next/link";
import {
  BulletList,
  FaqList,
  LinkGrid,
  MarketingShell,
  SeoCtaBand,
  SeoHero,
  SeoSection,
} from "@/components/marketing/SeoPrimitives";
import { JsonLd } from "@/components/seo/JsonLd";
import { PLATFORM_FEE_CENTS } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import { breadcrumbJsonLd, faqPageJsonLd } from "@/lib/seo/jsonld";
import { JOB_MARKETS, JOBS_GUARANTEE, JOBS_PITCH } from "@/lib/seo/jobs";
import { absoluteUrl, buildPageMetadata } from "@/lib/seo/site";

const PATH = "/how-much-do-appearance-attorneys-make";

const FAQS = [
  {
    question: "How much do appearance attorneys make in Nevada?",
    answer:
      "Routine court appearances often pay about $125–200 flat. Law and motion commonly runs about $175–275+. Depositions are usually hourly and set by the hiring firm. Exact offers appear on each request before you accept.",
  },
  {
    question: "Do appearance attorneys keep 100% of the fee?",
    answer: `Yes. On Nevada Appearances, the hiring firm sets the attorney fee and pays a separate flat matched booking fee (${formatCurrency(PLATFORM_FEE_CENTS)}). Nothing is taken from your posted fee.`,
  },
  {
    question: "What is a typical attorney appearance fee vs per diem rate?",
    answer:
      "On Nevada Appearances, court coverage is posted as a flat appearance fee for that hearing, not a day rate, and depositions are hourly. “Per diem attorney” is a common synonym for the same work.",
  },
  {
    question: "What affects appearance attorney rates?",
    answer:
      "County, hearing type, lead time, remote vs in-person, parking and travel, and how competitive the offer needs to be to match quickly. Las Vegas offers often run slightly above the rest of the state; rural courts may need a travel-adjusted offer.",
  },
  {
    question: "When do appearance attorneys get paid?",
    answer:
      "The firm is charged when you accept and the fee is held on the platform. After you appear and submit your appearance report — and once Stripe payout setup is complete — 100% of the posted fee is released to you through Stripe Connect automatically 48 hours after the report, unless the firm flags an issue for admin review. You are not chasing invoices from firms you have never met.",
  },
];

export const metadata: Metadata = buildPageMetadata({
  title: "How Much Do Appearance Attorneys Make in Nevada?",
  description:
    "Nevada appearance attorney rates for court coverage and depositions. Typical flat fees, what affects pay, and how you keep 100% of the posted fee.",
  path: PATH,
  keywords: [
    "how much do appearance attorneys make",
    "how much do per diem attorneys make",
    "attorney appearance fee",
    "per diem attorney rates Nevada",
    "appearance attorney rates Nevada",
    "court appearance attorney pay",
  ],
});

export default function AppearanceAttorneyRatesPage() {
  const pageUrl = absoluteUrl(PATH);

  return (
    <MarketingShell>
      <JsonLd data={faqPageJsonLd(FAQS, pageUrl)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Appearance attorney rates", path: PATH },
        ])}
      />

      <SeoHero
        eyebrow="Rate guide"
        title="How Much Do Appearance Attorneys Make in Nevada?"
        description="Planning ranges for court appearances and depositions — plus how pay works when you keep 100% of the posted fee."
        showGuarantee
        guaranteeText={JOBS_GUARANTEE}
        primaryCta={{
          href: "/signup?role=attorney",
          label: "Join free",
        }}
        secondaryCta={{
          href: "/appearance-attorney-jobs",
          label: "See open jobs",
        }}
      />

      <SeoSection title="Typical Nevada appearance attorney rates">
        <p className="max-w-3xl text-navy-600">
          Offers vary by county, hearing type, and lead time. Use these as
          planning ranges — every request shows the exact attorney budget before
          you accept, and that posted amount is what you keep.
        </p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: "Routine court appearance",
              detail: "Status check, calendar call",
              range: "Often ~$125–200+ flat",
            },
            {
              title: "Law & motion",
              detail: "Argued calendars and contested hearings",
              range: "Often ~$175–275+ flat",
            },
            {
              title: "Emergency / rush",
              detail: "Short lead time premium",
              range: "Baseline × urgency",
            },
            {
              title: "Summary eviction",
              detail: "Justice court eviction calendars",
              range: "Often in the routine range",
            },
            {
              title: "Deposition coverage",
              detail: "In-person or remote, hourly",
              range: "Hourly tiers set by the firm",
            },
            {
              title: "Trial / evidentiary",
              detail: "Trial day or witness coverage",
              range: "Higher flat budgets",
            },
          ].map((item) => (
            <li
              key={item.title}
              className="rounded-lg border border-navy-100 bg-white p-4"
            >
              <p className="font-semibold text-navy-900">{item.title}</p>
              <p className="mt-1 text-sm text-navy-600">{item.detail}</p>
              <p className="mt-2 text-sm font-medium text-gold-600">{item.range}</p>
            </li>
          ))}
        </ul>
      </SeoSection>

      <SeoSection
        title="You keep 100% of the posted fee"
        className="border-t border-navy-100 bg-navy-50/60"
      >
        <p className="max-w-3xl text-navy-600">
          The hiring firm sets your fee and pays a separate flat matched booking
          fee of {formatCurrency(PLATFORM_FEE_CENTS)}. Nevada Appearances
          does not take a percentage of attorney fees. That is the headline
          difference from agency models that skim the appearance fee.
        </p>
        <div className="mt-6">
          <BulletList
            items={[
              "See the fee before you accept — no bidding war",
              "Firms pay the booking fee; you keep the posted attorney fee",
              "Paid by card through Stripe after completed work",
              "Nevada-only network; every attorney checked against State Bar records",
            ]}
          />
        </div>
      </SeoSection>

      <SeoSection title="What moves the rate up or down">
        <BulletList
          items={[
            "County: Las Vegas slightly above the rest of the state; rural courts add travel time",
            "Hearing type: argued law & motion pays more than a short status check",
            "Lead time: same-day and next-morning work usually needs a stronger offer",
            "Remote vs in-person: travel, parking, and security wait time matter",
            "Complexity: trial and evidentiary coverage sits above routine calendars",
          ]}
        />
        <p className="mt-6 max-w-3xl text-sm text-navy-500">
          Hiring firms comparing budgets should also see{" "}
          <Link
            href="/appearance-attorney-pricing"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            appearance attorney pricing
          </Link>
          .
        </p>
      </SeoSection>

      <SeoSection title="Per diem vs appearance attorney wording">
        <p className="max-w-3xl text-navy-600">
          Searchers sometimes look up “per diem attorney rates” or “how much do
          per diem attorneys make.” On this platform, the primary term is{" "}
          <strong className="font-semibold text-navy-900">appearance attorney</strong>
          , usually paid a flat fee for a specific hearing rather than a full-day
          per diem. We use “appearance attorney” as the primary phrase and “per
          diem” only as a secondary synonym.
        </p>
        <p className="mt-4 text-sm text-navy-500">
          Related:{" "}
          <Link
            href="/per-diem-attorney-nevada"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            per diem attorney Nevada
          </Link>
          {" · "}
          <Link
            href="/appearance-attorney-jobs"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            appearance attorney jobs
          </Link>
        </p>
      </SeoSection>

      <SeoSection title="Find paid work by market" className="border-t border-navy-100">
        <LinkGrid
          links={JOB_MARKETS.slice(0, 6).map((m) => ({
            href: `/appearance-attorney-jobs/${m.slug}`,
            label: `${m.label} appearance attorney jobs`,
          }))}
        />
      </SeoSection>

      <SeoSection title="Appearance attorney pay FAQ">
        <FaqList faqs={FAQS} />
      </SeoSection>

      <SeoCtaBand
        title="See live fees on open jobs"
        description={JOBS_PITCH}
        primaryHref="/signup?role=attorney"
        primaryLabel="Create attorney account"
        secondaryHref="/appearance-attorney-jobs"
        secondaryLabel="Browse open requests"
      />
    </MarketingShell>
  );
}
