import type { Metadata } from "next";
import {
  LinkGrid,
  MarketingShell,
  SeoCtaBand,
  SeoHero,
  SeoSection,
} from "@/components/marketing/SeoPrimitives";
import { DirectoryDisclaimer } from "@/components/directory/DirectoryDisclaimer";
import { JsonLd } from "@/components/seo/JsonLd";
import { getDirectoryCounty, getPublicDirectoryCounties } from "@/lib/directory";
import { COURTHOUSE_PROFILES } from "@/lib/directory/courthouse-profiles";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata } from "@/lib/seo/site";
import { WC_VENUES } from "@/lib/seo/wc-hearings";
import { formatCountyName } from "@/lib/constants";

export const metadata: Metadata = buildPageMetadata({
  title: "Nevada Remote Appearance Directory | Official Court Links",
  description:
    "Free directory of official Nevada remote appearance information — Eighth Judicial District Court (Las Vegas) and Second Judicial District Court (Reno) Zoom links and instructions, by county and courthouse.",
  path: "/courtroom-directory",
  keywords: [
    "Nevada remote appearance",
    "Eighth Judicial District Court Zoom",
    "Washoe courts online hearings",
    "Las Vegas virtual court hearing",
    "remote court appearance links",
  ],
});

export default function DirectoryIndexPage() {
  const counties = getPublicDirectoryCounties();

  return (
    <MarketingShell>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Courtroom directory", path: "/courtroom-directory" },
        ])}
      />
      <SeoHero
        eyebrow="Free directory"
        title="Nevada remote appearance directory"
        description="Official remote-appearance instructions organized by county and courthouse. Lookups are free. Coverage requests sit next to every result."
        primaryCta={{ href: "/courtroom-directory/clark", label: "Browse Clark County" }}
        secondaryCta={{
          href: "/signup?role=firm&from=courtroom-directory",
          label: "Request coverage",
        }}
        showGuarantee={false}
      />

      <SeoSection>
        <DirectoryDisclaimer />
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "Where do I go?",
              body: "A button to join, check in, or open the court’s official instructions.",
            },
            {
              title: "What do I need to do first?",
              body: "Court-published registration, notice, or check-in steps for that workflow.",
            },
            {
              title: "How current is this?",
              body: "The official source and the date we last verified it.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-lg border border-navy-100 bg-white p-5"
            >
              <h2 className="text-base font-semibold text-navy-900">
                {item.title}
              </h2>
              <p className="mt-2 text-sm text-navy-600">{item.body}</p>
            </div>
          ))}
        </div>
      </SeoSection>

      {COURTHOUSE_PROFILES.length > 0 ? (
        <SeoSection
          title="Most-searched courthouse guides"
          className="border-t border-navy-100 bg-navy-50/60"
        >
          <p className="mb-6 max-w-2xl text-navy-600">
            Address, hours (Pacific Time), parking, departments, e-filing, and
            remote-appearance rules from official court sources — plus a
            one-click appearance request.
          </p>
          <LinkGrid
            links={COURTHOUSE_PROFILES.map((p) => ({
              href: `/courtroom-directory/${p.countySlug}/${p.courthouseSlug}`,
              label: p.displayName,
              description: `${formatCountyName(getDirectoryCounty(p.countySlug)?.name ?? "")} · ${p.city}`,
            }))}
          />
        </SeoSection>
      ) : null}

      <SeoSection title="Counties with official remote links">
        <p className="mb-6 max-w-2xl text-navy-600">
          Counties where we have a dedicated remote-appearance or check-in
          page. Coverage depth is labeled on each county page.
        </p>
        <LinkGrid
          links={counties.map((c) => ({
            href: `/courtroom-directory/${c.slug}`,
            label: formatCountyName(c.name),
            description: c.coverageLabel,
          }))}
        />
      </SeoSection>

      <SeoSection
        title="Workers' compensation hearings"
        className="border-t border-navy-100"
      >
        <p className="mb-6 max-w-2xl text-navy-600">
          Nevada has no workers&apos; compensation court. Hearing Officers and
          Appeals Officers of the Nevada Hearings Division sit in Las Vegas and
          Carson City.
        </p>
        <LinkGrid
          links={WC_VENUES.map((v) => ({
            href: `/workers-compensation-hearing-representative/${v.slug}`,
            label: v.name,
            description: v.address,
          }))}
        />
      </SeoSection>

      <SeoCtaBand
        title="Need someone to cover the hearing?"
        description="Directory lookups stay free. When you need appearance counsel, post a request — you only pay if matched."
        primaryHref="/signup?role=firm&from=courtroom-directory"
        primaryLabel="Request coverage"
        secondaryHref="/court-appearance-coverage"
        secondaryLabel="How coverage works"
      />
    </MarketingShell>
  );
}
