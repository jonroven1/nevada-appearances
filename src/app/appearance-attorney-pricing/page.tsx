import type { Metadata } from "next";
import Link from "next/link";
import {
  BulletList,
  MarketingShell,
  SeoCtaBand,
  SeoHero,
  SeoSection,
} from "@/components/marketing/SeoPrimitives";
import {
  DEPOSITION_TIER_EXPERIENCE,
  DEPOSITION_TIER_RATE_RANGE,
  PLATFORM_FEE_CENTS,
} from "@/lib/constants";
import { CARD_PROCESSING_DISCLOSURE } from "@/lib/card-processing";
import { formatCurrency } from "@/lib/utils";
import { JsonLd } from "@/components/seo/JsonLd";
import { serviceJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Appearance Attorney Pricing | Nevada Flat Rates",
  description:
    "Transparent appearance attorney pricing in Nevada. Flat rates for court coverage, hourly deposition tiers, and a flat matched booking fee only when you match.",
  path: "/appearance-attorney-pricing",
  keywords: [
    "appearance attorney pricing",
    "per diem attorney Nevada",
    "court appearance coverage cost",
    "deposition coverage rates Nevada",
  ],
});

export default function PricingPage() {
  return (
    <MarketingShell>
      <JsonLd
        data={serviceJsonLd({
          name: "Appearance attorney coverage — pricing",
          description:
            "Flat appearance-attorney fees set by the hiring firm plus a flat booking fee charged only when an attorney accepts.",
          path: "/appearance-attorney-pricing",
          serviceType: "Court appearance coverage",
        })}
      />
      <SeoHero
        eyebrow="Pricing"
        title="Clear appearance attorney pricing before you post"
        description="See estimated flat rates for court appearances and hourly tiers for depositions. You’re charged only when an attorney accepts your request."
        secondaryCta={{
          href: "/signup?role=attorney",
          label: "Join as an appearance attorney",
        }}
      />

      <SeoSection title="Court appearances (flat fee)">
        <p className="max-w-3xl text-navy-600">
          Court coverage uses appearance-type baselines adjusted for county,
          hearing type, lead time, and remote vs. in-person. You pick Minimum,
          Recommended, or Better offer — higher tiers generally match faster.
        </p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: "Routine appearance",
              detail: "Status check, calendar call, pretrial conference",
              range: "Often ~$125–200+ attorney budget",
            },
            {
              title: "Law & motion",
              detail: "Argued motions, contested calendars",
              range: "Often ~$175–275+ attorney budget",
            },
            {
              title: "Special / limited",
              detail: "Jurisdiction, quash, limited purpose",
              range: "Often ~$150–225+ attorney budget",
            },
            {
              title: "Trial / evidentiary",
              detail: "Trial day or witness coverage",
              range: "Higher flat budgets; complexity-driven",
            },
            {
              title: "Emergency / rush",
              detail: "Short lead time premium applies",
              range: "Same baselines × urgency multiplier",
            },
            {
              title: "County adjustments",
              detail: "Las Vegas slightly above the rest of the state",
              range: "See county pages for local notes",
            },
          ].map((item) => (
            <li
              key={item.title}
              className="rounded-lg border border-navy-100 bg-white p-4"
            >
              <p className="font-semibold text-navy-900">{item.title}</p>
              <p className="mt-1 text-sm text-navy-600">{item.detail}</p>
              <p className="mt-2 text-sm font-medium text-gold-600">
                {item.range}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-navy-500">
          Exact quotes are calculated when you create a request. Ranges above
          are illustrative midpoints, not guarantees.
        </p>
      </SeoSection>

      <SeoSection title="Depositions (hourly)" className="border-t border-navy-100">
        <p className="max-w-3xl text-navy-600">
          Deposition coverage is hourly. You set expected hours; we show tier
          totals before you post.
        </p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-3">
          {(
            [
              ["minimum", "Minimum"],
              ["recommended", "Recommended"],
              ["better_offer", "Better offer"],
            ] as const
          ).map(([key, label]) => (
            <li
              key={key}
              className="rounded-lg border border-navy-100 bg-white p-4"
            >
              <p className="font-semibold text-navy-900">{label}</p>
              <p className="mt-1 text-sm text-navy-600">
                {DEPOSITION_TIER_EXPERIENCE[key]}
              </p>
              <p className="mt-2 text-sm font-medium text-gold-600">
                {DEPOSITION_TIER_RATE_RANGE[key]}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-navy-500">
          More detail on{" "}
          <Link
            href="/deposition-coverage"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            deposition coverage
          </Link>
          .
        </p>
      </SeoSection>

      <SeoSection title="Matched booking fee">
        <p className="max-w-3xl text-navy-600">
          A flat matched booking fee of{" "}
          <span className="font-semibold text-navy-900">
            {formatCurrency(PLATFORM_FEE_CENTS)}
          </span>{" "}
          is added on every matched job — same amount regardless of appearance
          type or budget. No match by your deadline — you are not charged.
        </p>
        <div className="mt-6">
          <BulletList
            items={[
              "Card on file is authorized up front; charged on acceptance",
              "Price boosts available if a request sits open too long",
              "Attorney payout is the budget you set (they see the offer clearly)",
            ]}
          />
        </div>
      </SeoSection>

      <SeoSection title="Card processing">
        <p className="max-w-3xl text-navy-600">
          {CARD_PROCESSING_DISCLOSURE} The checkout total always shows appearance
          fee + matched booking fee + card processing before you post.
        </p>
      </SeoSection>

      <SeoCtaBand
        title="See your quote on the next request"
        description="Create a hiring account and get live pricing for your county, hearing type, and date."
        secondaryHref="/signup?role=attorney"
        secondaryLabel="Join as an appearance attorney"
      />
    </MarketingShell>
  );
}
