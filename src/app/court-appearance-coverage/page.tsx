import type { Metadata } from "next";
import Link from "next/link";
import {
  BulletList,
  LinkGrid,
  MarketingShell,
  SeoCtaBand,
  SeoHero,
  SeoSection,
} from "@/components/marketing/SeoPrimitives";
import { COUNTY_SEO_PAGES } from "@/lib/seo/counties";
import { HEARING_SEO_PAGES } from "@/lib/seo/hearings";
import { JsonLd } from "@/components/seo/JsonLd";
import { serviceJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Court Appearance Coverage | Nevada Appearance Attorneys",
  description:
    "Nevada court appearance coverage for hearings statewide. Hire appearance counsel for status checks, motions, emergency hearings, evictions, and more — only pay if matched.",
  path: "/court-appearance-coverage",
  keywords: [
    "court appearance coverage",
    "Nevada appearance attorney",
    "appearance counsel Nevada",
    "court coverage for attorneys",
    "hearing coverage attorney",
    "special appearance attorney Nevada",
    "attorney appearance services",
  ],
});

export default function CourtAppearanceCoveragePage() {
  return (
    <MarketingShell>
      <JsonLd
        data={serviceJsonLd({
          name: "Nevada court appearance coverage",
          description:
            "Nevada court appearance coverage for hearings statewide: status checks, motions, emergency hearings, and more, by Nevada-licensed appearance attorneys.",
          path: "/court-appearance-coverage",
          serviceType: "Court appearance coverage",
        })}
      />
      <SeoHero
        eyebrow="Court appearance coverage"
        title="Nevada court appearance coverage for busy firms"
        description="Submit one request. We notify appearance attorneys who cover that county, courthouse, and hearing type — without posting to a public board. We are not a lawyer referral service."
        secondaryCta={{
          href: "/appearance-attorney-pricing",
          label: "See pricing",
        }}
      />

      <SeoSection title="What we cover">
        <p className="max-w-3xl text-navy-600">
          Hiring firms and out-of-county counsel use Nevada Appearances for
          special appearances, per diem coverage, and freelance appearance
          attorney support across Nevada district, justice, and municipal
          courts, the workers&apos; comp Hearings Division, and selected
          federal calendars.
        </p>
        <div className="mt-6 grid gap-8 md:grid-cols-2">
          <BulletList
            items={[
              "Status checks and calendar calls",
              "Law & motion / argued hearings",
              "Emergency motions and orders shortening time",
              "Settlement conferences",
              "Summary eviction calendars",
              "Probate, family, and civil departments",
            ]}
          />
          <BulletList
            items={[
              "Attorneys list a State Bar of Nevada number on their profile",
              "Flat pricing before you post",
              "Charged only when an attorney accepts",
              "Same-day and last-minute options",
              "Post-hearing outcome reports",
              "Statewide coverage — strongest in major counties",
            ]}
          />
        </div>
      </SeoSection>

      <SeoSection title="How court coverage works" className="border-t border-navy-100">
        <ol className="max-w-3xl space-y-4 text-navy-700">
          <li>
            <span className="font-semibold text-navy-900">1. Post the hearing</span>{" "}
            — county, courthouse, date, hearing type, and instructions (under 60
            seconds).
          </li>
          <li>
            <span className="font-semibold text-navy-900">2. We notify covering attorneys</span>{" "}
            — attorneys who listed that county and practice area, not a public board.
          </li>
          <li>
            <span className="font-semibold text-navy-900">3. First accept wins</span>{" "}
            — your card is charged only then. No match by the deadline? No charge.
          </li>
        </ol>
      </SeoSection>

      <SeoSection title="Coverage by hearing type" className="bg-navy-50/60">
        <LinkGrid
          links={HEARING_SEO_PAGES.filter((h) => h.slug !== "deposition").map(
            (h) => ({
              href: `/hearings/${h.slug}`,
              label: h.name,
            })
          )}
        />
        <p className="mt-4 text-sm text-navy-500">
          Need a deposition instead? See{" "}
          <Link
            href="/deposition-coverage"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            deposition coverage
          </Link>
          .
        </p>
      </SeoSection>

      <SeoSection title="Major Nevada counties">
        <LinkGrid
          links={COUNTY_SEO_PAGES.map((c) => ({
            href: `/counties/${c.slug}`,
            label: `${c.name} appearance attorneys`,
          }))}
        />
      </SeoSection>

      <SeoCtaBand
        title="Need an appearance attorney for your next hearing?"
        description="Post a request and get matched with Nevada appearance counsel. Only pay if matched."
        secondaryHref="/last-minute-appearance-attorney"
        secondaryLabel="Need same-day coverage?"
      />
    </MarketingShell>
  );
}
