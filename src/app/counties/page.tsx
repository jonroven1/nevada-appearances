import type { Metadata } from "next";
import {
  LinkGrid,
  MarketingShell,
  SeoCtaBand,
  SeoHero,
  SeoSection,
} from "@/components/marketing/SeoPrimitives";
import { JOB_MARKETS } from "@/lib/seo/jobs";
import { COUNTY_SEO_PAGES, countyDisplayName } from "@/lib/seo/counties";
import { buildPageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Nevada Counties | Local Appearance Attorney Coverage",
  description:
    "Browse appearance attorney coverage by Nevada county — courthouse details, hearing types, pricing notes, and lead times for major counties.",
  path: "/counties",
  keywords: [
    "Nevada appearance attorney",
    "local appearance counsel",
    "court coverage by county",
  ],
});

export default function CountiesIndexPage() {
  return (
    <MarketingShell>
      <SeoHero
        eyebrow="Location coverage"
        title="Appearance attorneys by Nevada county"
        description="Start with the largest counties — each page includes courthouses, hearing types, expected pricing, lead time, and local coverage details. We avoid thin city-page spam."
      />
      <SeoSection title="Attorneys: find work by market">
        <p className="max-w-3xl text-navy-600">
          Practice in Las Vegas, Reno, or Carson City? Join free and keep 100%
          of the posted fee.
        </p>
        <div className="mt-6">
          <LinkGrid
            links={JOB_MARKETS.map((m) => ({
              href: `/appearance-attorney-jobs/${m.slug}`,
              label: `${m.label} appearance attorney jobs`,
            }))}
          />
        </div>
      </SeoSection>
      <SeoSection title="All county pages" className="border-t border-navy-100">
        <LinkGrid
          links={COUNTY_SEO_PAGES.map((c) => ({
            href: `/counties/${c.slug}`,
            label: `Hire an appearance attorney in ${countyDisplayName(c)}`,
            description: c.pricingRange,
          }))}
        />
      </SeoSection>
      <SeoCtaBand
        title="Don’t see your county?"
        description="We still take requests statewide. Post your hearing with the county name — attorneys who cover that area can accept."
      />
    </MarketingShell>
  );
}
