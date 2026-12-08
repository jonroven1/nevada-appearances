import type { Metadata } from "next";
import Link from "next/link";
import {
  BulletList,
  MarketingShell,
  SeoCtaBand,
  SeoHero,
  SeoSection,
} from "@/components/marketing/SeoPrimitives";
import { JsonLd } from "@/components/seo/JsonLd";
import { serviceJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata } from "@/lib/seo/site";
import {
  DEPOSITION_TIER_EXPERIENCE,
  DEPOSITION_TIER_RATE_RANGE,
} from "@/lib/constants";

export const metadata: Metadata = buildPageMetadata({
  title: "Deposition Coverage Attorney Nevada | In-Person & Remote",
  description:
    "Hire a deposition appearance attorney in Nevada. In-person or remote deposition coverage — local counsel billed hourly. Only pay if matched.",
  path: "/deposition-coverage",
  keywords: [
    "deposition appearance attorney",
    "deposition coverage attorney Nevada",
    "attorney to cover deposition",
    "local counsel for deposition",
    "Nevada deposition coverage",
    "remote deposition appearance attorney",
    "in-person deposition coverage",
    "deposition attorney for hire",
  ],
});

export default function DepositionCoveragePage() {
  return (
    <MarketingShell>
      <JsonLd
        data={serviceJsonLd({
          name: "Deposition coverage attorneys in Nevada",
          description:
            "In-person and remote deposition coverage by Nevada-licensed appearance attorneys.",
          path: "/deposition-coverage",
          serviceType: "Deposition coverage",
        })}
      />
      <SeoHero
        eyebrow="Deposition coverage"
        title="Nevada deposition coverage — local counsel on demand"
        description="Need an attorney to cover a deposition? Post the notice, set expected hours, and we match you with a deposition appearance attorney for in-person or remote coverage."
        secondaryCta={{
          href: "/hearings/deposition",
          label: "Deposition hiring tips",
        }}
      />

      <SeoSection title="In-person and remote deposition counsel">
        <p className="max-w-3xl text-navy-600">
          Firms hire Nevada Appearances when lead counsel cannot attend —
          defending a witness, covering a party deposition, or providing local
          counsel for an out-of-town matter. You control the hour estimate and
          experience tier before you post.
        </p>
        <div className="mt-8 grid gap-8 md:grid-cols-2">
          <div>
            <h3 className="font-semibold text-navy-900">In-person coverage</h3>
            <div className="mt-3">
              <BulletList
                items={[
                  "Counsel arrives at the noticed location",
                  "Hour estimate should include travel buffer",
                  "Strongest pools in Las Vegas and Reno",
                ]}
              />
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-navy-900">Remote coverage</h3>
            <div className="mt-3">
              <BulletList
                items={[
                  "Zoom / remote platform appearances",
                  "Often faster to staff statewide",
                  "Slightly lower location multiplier than in-person",
                ]}
              />
            </div>
          </div>
        </div>
      </SeoSection>

      <SeoSection title="Hourly experience tiers" className="border-t border-navy-100">
        <p className="max-w-3xl text-navy-600">
          Depositions are billed hourly. Choose a tier that matches the
          complexity of the witness and subject matter:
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
          Final quotes also reflect county, lead time, and remote vs. in-person.{" "}
          <Link
            href="/appearance-attorney-pricing"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            Full pricing overview
          </Link>
          .
        </p>
      </SeoSection>

      <SeoSection title="What to include in your request">
        <BulletList
          items={[
            "Deposition notice and location (or Zoom link process)",
            "Expected hours (including breaks)",
            "Role: defend, attend, or examine",
            "Key exhibits, prior transcripts, and outline",
            "Whether the witness is a party, PMK, or third party",
          ]}
        />
      </SeoSection>

      <SeoCtaBand
        title="Hire a deposition appearance attorney"
        description="Post your deposition details and get matched with Nevada local counsel. Only pay if matched."
        secondaryHref="/court-appearance-coverage"
        secondaryLabel="Need a court hearing instead?"
      />
    </MarketingShell>
  );
}
