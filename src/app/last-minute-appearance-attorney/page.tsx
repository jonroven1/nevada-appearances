import type { Metadata } from "next";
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

export const metadata: Metadata = buildPageMetadata({
  title: "Last-Minute Appearance Attorney in Nevada",
  description:
    "Need a last minute or same day appearance attorney in Nevada? Emergency court appearance coverage with rapid matching — only pay if matched.",
  path: "/last-minute-appearance-attorney",
  keywords: [
    "last minute appearance attorney",
    "same day appearance attorney",
    "emergency court appearance coverage",
    "find an appearance attorney",
    "hire an appearance attorney",
    "attorney to cover hearing",
    "lawyer to attend court hearing",
    "local attorney for court appearance",
  ],
});

export default function LastMinuteAppearancePage() {
  return (
    <MarketingShell>
      <JsonLd
        data={serviceJsonLd({
          name: "Last-minute appearance attorney coverage",
          description:
            "Same-day and next-morning court appearance coverage across Nevada.",
          path: "/last-minute-appearance-attorney",
          serviceType: "Same-day court appearance coverage",
        })}
      />
      <SeoHero
        eyebrow="Urgent coverage"
        title="Last-minute and same-day appearance attorneys"
        description="Calendar conflict, illness, or a hearing that landed overnight? Post an urgent request and we broadcast to Nevada appearance attorneys available on short notice."
        primaryCta={{ href: "/signup?role=firm", label: "Request same-day coverage" }}
        secondaryCta={{
          href: "/court-appearance-coverage",
          label: "How coverage works",
        }}
      />

      <SeoSection title="On-demand appearance attorneys">
        <p className="max-w-3xl text-navy-600">
          On-demand legal coverage in Nevada is a hearing or deposition
          that needs a lawyer today or tomorrow. You post the courthouse, the
          time, and the rate. Available appearance attorneys in that county see
          the request and accept it if they can be there. You pay only if
          someone accepts.
        </p>
      </SeoSection>

      <SeoSection title="Built for urgent-intent searches" className="border-t border-navy-100">
        <p className="max-w-3xl text-navy-600">
          When you need to find an appearance attorney fast — a lawyer to attend
          a court hearing this morning, or local counsel for an emergency ex
          parte — speed and a competitive offer matter more than anything else.
        </p>
        <div className="mt-6">
          <BulletList
            items={[
              "Set a short acceptance deadline so available counsel move first",
              "Use Recommended or Better offer tiers for <24 hour hearings",
              "Upload papers immediately — attorneys accept faster with context",
              "Name the exact courthouse and department when you know them",
            ]}
          />
        </div>
      </SeoSection>

      <SeoSection title="What “same day” usually means" className="border-t border-navy-100">
        <div className="grid gap-8 md:grid-cols-2">
          <div>
            <h3 className="font-semibold text-navy-900">Best odds</h3>
            <div className="mt-3">
              <BulletList
                items={[
                  "Routine status checks and calendar calls",
                  "Emergency hearings posted before 8 a.m.",
                  "Las Vegas and Reno courthouses",
                  "Remote depositions",
                ]}
              />
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-navy-900">Harder same-day fills</h3>
            <div className="mt-3">
              <BulletList
                items={[
                  "Argued summary judgment with heavy papers",
                  "Rural or distant branch courts",
                  "Long in-person depositions starting within hours",
                  "Federal appearances needing admission checks",
                ]}
              />
            </div>
          </div>
        </div>
        <p className="mt-6 max-w-3xl text-navy-600">
          Short lead time increases pricing multipliers. You still only pay if
          an attorney accepts before your deadline — no match, no charge.
        </p>
      </SeoSection>

      <SeoCtaBand
        title="Hire an appearance attorney now"
        description="Create a hiring account, post the hearing, and get matched. Emergency coverage is one of our most common request types."
      />
    </MarketingShell>
  );
}
