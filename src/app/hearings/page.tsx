import type { Metadata } from "next";
import {
  LinkGrid,
  MarketingShell,
  SeoCtaBand,
  SeoHero,
  SeoSection,
} from "@/components/marketing/SeoPrimitives";
import { HEARING_SEO_PAGES } from "@/lib/seo/hearings";
import { buildPageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Hearing Types | Nevada Appearance Attorney Coverage",
  description:
    "Appearance attorney coverage by hearing type — status checks, motions, emergency hearings, summary evictions, probate, family, depositions, and more.",
  path: "/hearings",
  keywords: [
    "hearing coverage attorney",
    "court appearance coverage",
    "appearance attorney Nevada",
  ],
});

export default function HearingsIndexPage() {
  return (
    <MarketingShell>
      <SeoHero
        eyebrow="By hearing type"
        title="Appearance coverage for common Nevada proceedings"
        description="Lower-volume searches, higher intent. Each page explains what to expect, lead time, pricing notes, and how to brief local counsel. Workers’ compensation covers the Nevada Hearings Division in Las Vegas and Carson City."
      />
      <SeoSection>
        <LinkGrid
          links={HEARING_SEO_PAGES.map((h) => ({
            href: `/hearings/${h.slug}`,
            label: h.name,
            description: h.pricingNote,
          }))}
        />
      </SeoSection>
      <SeoCtaBand
        title="Ready to post a hearing?"
        description="Create a hiring account and match with Nevada appearance counsel."
      />
    </MarketingShell>
  );
}
