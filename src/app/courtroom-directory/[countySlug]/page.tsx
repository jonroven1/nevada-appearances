import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  LinkGrid,
  MarketingShell,
  SeoCtaBand,
  SeoHero,
  SeoSection,
} from "@/components/marketing/SeoPrimitives";
import { CoverageBadge } from "@/components/directory/CoverageBadge";
import { CountyActions } from "@/components/directory/CountyActions";
import { DirectoryDisclaimer } from "@/components/directory/DirectoryDisclaimer";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  coverageRequestHref,
  formatVerifiedDate,
  getDepartmentsForCounty,
  getDirectoryCounty,
  getPublicDirectoryCountySlugs,
  listCourthousesForCounty,
} from "@/lib/directory";
import { getCourthouseProfilesForCounty } from "@/lib/directory/courthouse-profiles";
import {
  countyDirectoryDescription,
  nearbyDirectoryCounties,
} from "@/lib/directory/related";
import { formatCountyName } from "@/lib/constants";
import { wcVenuesForCounty } from "@/lib/seo/wc-hearings";
import { COUNTY_SEO_PAGES, countyDisplayName } from "@/lib/seo/counties";
import { getJobMarketForCounty } from "@/lib/seo/jobs";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata } from "@/lib/seo/site";

type PageProps = {
  params: Promise<{ countySlug: string }>;
};

export async function generateStaticParams() {
  return getPublicDirectoryCountySlugs().map((countySlug) => ({ countySlug }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { countySlug } = await params;
  const county = getDirectoryCounty(countySlug);
  if (!county) return {};
  return buildPageMetadata({
    title: `${formatCountyName(county.name)} Remote Appearances | Official Links`,
    description: countyDirectoryDescription(county),
    path: `/courtroom-directory/${county.slug}`,
    keywords: [
      `${county.name} remote appearance`,
      `${county.name} virtual courtroom`,
      `${formatCountyName(county.name)} court remote appearance`,
    ],
  });
}

export default async function DirectoryCountyPage({ params }: PageProps) {
  const { countySlug } = await params;
  const county = getDirectoryCounty(countySlug);
  if (!county?.hasRemoteLink) notFound();

  const courthouses = listCourthousesForCounty(county.slug);
  const departments = getDepartmentsForCounty(county.slug);
  const coverageHref = coverageRequestHref({ county: county.name });
  const seoCounty = COUNTY_SEO_PAGES.find((c) => c.countyKey === county.name);
  const jobMarket = seoCounty ? getJobMarketForCounty(seoCounty.slug) : undefined;
  const profiles = getCourthouseProfilesForCounty(county.slug);
  const profiledSlugs = new Set(profiles.map((p) => p.courthouseSlug));
  const wcVenues = wcVenuesForCounty(county.name);
  const countyLabel = formatCountyName(county.name);
  const nearbyCounties = nearbyDirectoryCounties(county);

  return (
    <MarketingShell>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Courtroom directory", path: "/courtroom-directory" },
          { name: countyLabel, path: `/courtroom-directory/${county.slug}` },
        ])}
      />
      <SeoHero
        eyebrow={countyLabel}
        title={`${countyLabel} remote appearance links`}
        description={county.workflowSummary}
        primaryCta={{
          href: coverageHref,
          label: "Need an attorney to cover this hearing?",
        }}
        secondaryCta={{
          href: "/courtroom-directory",
          label: "All counties",
        }}
        showGuarantee={false}
      />

      <SeoSection>
        <div className="flex flex-wrap items-center gap-3">
          <CoverageBadge
            level={county.coverageLevel}
            label={county.coverageLabel}
          />
          <span className="text-sm text-navy-500">
            Last verified {formatVerifiedDate(county.lastVerified)}
          </span>
        </div>
        <div className="mt-6">
          <DirectoryDisclaimer />
        </div>
        <div className="mt-8">
          <CountyActions
            instructionsUrl={county.remoteInstructionsUrl}
            coverageHref={coverageHref}
            countySlug={county.slug}
          />
        </div>
        <dl className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-navy-100 bg-white p-4">
            <dt className="text-sm font-medium text-navy-500">Official source</dt>
            <dd className="mt-1">
              <a
                href={county.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-navy-900 underline-offset-2 hover:underline"
              >
                {county.sourceLabel}
              </a>
            </dd>
          </div>
          <div className="rounded-lg border border-navy-100 bg-white p-4">
            <dt className="text-sm font-medium text-navy-500">Court website</dt>
            <dd className="mt-1">
              <a
                href={county.officialCourtUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-navy-900 underline-offset-2 hover:underline"
              >
                {county.officialCourtUrl.replace(/^https?:\/\//, "")}
              </a>
            </dd>
          </div>
        </dl>
      </SeoSection>

      {departments.length > 0 ? (
        <SeoSection
          title="Civil departments"
          className="border-t border-navy-100 bg-navy-50/60"
        >
          <p className="mb-6 max-w-2xl text-navy-600">
            Department pages answer where to go, what to do first, and how
            current the official source is.
          </p>
          <LinkGrid
            links={departments.map((d) => ({
              href: `/courtroom-directory/${county.slug}/${d.courthouseSlug}/${d.slug}`,
              label: d.name,
              description: `${d.caseType}${d.judge ? ` · ${d.judge}` : ""}`,
            }))}
          />
        </SeoSection>
      ) : (
        <SeoSection
          title="Coverage note"
          className="border-t border-navy-100 bg-navy-50/60"
        >
          <p className="max-w-2xl text-navy-600">
            We have not published department-level join links for {countyLabel}{" "}
            yet. Use the official instructions above. If the court sends a
            Zoom link with the notice or posts it on the department page, that
            controls.
          </p>
        </SeoSection>
      )}

      {profiles.length > 0 ? (
        <SeoSection
          title={`${countyLabel} courthouse guides`}
          className="border-t border-navy-100"
        >
          <p className="mb-6 max-w-2xl text-navy-600">
            Hours, parking, departments, e-filing, and remote-appearance rules
            from official court sources.
          </p>
          <ul className="grid gap-4 md:grid-cols-2">
            {profiles.map((p) => (
              <li
                key={p.courthouseSlug}
                className="rounded-lg border border-navy-100 bg-white p-5"
              >
                <Link
                  href={`/courtroom-directory/${county.slug}/${p.courthouseSlug}`}
                  className="text-lg font-semibold text-navy-900 underline-offset-2 hover:underline"
                >
                  {p.displayName}
                </Link>
                <p className="mt-1 text-sm text-navy-500">
                  {p.streetAddress}, {p.city}, NV {p.postalCode}
                </p>
                <p className="mt-3 text-sm text-navy-700">{p.intro}</p>
                <dl className="mt-3 space-y-2 text-sm">
                  <div>
                    <dt className="font-medium text-navy-900">Hours</dt>
                    <dd className="text-navy-600">{p.hours[0]}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-navy-900">Remote appearances</dt>
                    <dd className="text-navy-600">{p.remote[0]}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-navy-900">Parking</dt>
                    <dd className="text-navy-600">{p.parking[0]}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-navy-900">E-filing</dt>
                    <dd className="text-navy-600">{p.eFiling[0]}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </SeoSection>
      ) : null}

      <SeoSection title={`${countyLabel} courthouses`}>
        <p className="mb-6 max-w-2xl text-navy-600">
          {courthouses.length === 1
            ? `${countyLabel} has one court location in this directory.`
            : `${countyLabel} has ${courthouses.length} court locations in this directory.`}{" "}
          Each page links the official remote-appearance instructions, nearby
          courts, and appearance-attorney coverage for that building.
        </p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {courthouses.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/courtroom-directory/${county.slug}/${c.slug}`}
                className="block rounded-lg border border-navy-100 bg-white px-4 py-3 transition hover:border-navy-200 hover:bg-navy-50"
              >
                <span className="font-medium text-navy-900">{c.name}</span>
                <span className="mt-1 block text-sm text-navy-500">
                  {c.address}
                </span>
                {profiledSlugs.has(c.slug) ? (
                  <span className="mt-1 block text-xs font-medium text-gold-600">
                    Full guide: hours, parking & departments
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </SeoSection>

      {wcVenues.length > 0 ? (
        <SeoSection
          title={`Workers' compensation hearings for ${countyLabel}`}
          className="border-t border-navy-100"
        >
          <LinkGrid
            links={wcVenues.map((v) => ({
              href: `/workers-compensation-hearing-representative/${v.slug}`,
              label: v.name,
              description: v.address,
            }))}
          />
        </SeoSection>
      ) : null}

      {nearbyCounties.length > 0 ? (
        <SeoSection title="Nearby county directories">
          <LinkGrid
            links={nearbyCounties.map((c) => ({
              href: `/courtroom-directory/${c.slug}`,
              label: `${formatCountyName(c.name)} remote appearances`,
              description: c.coverageLabel,
            }))}
          />
        </SeoSection>
      ) : null}

      {seoCounty ? (
        <SeoSection title={`More ${countyLabel} pages`} className="border-t border-navy-100">
          <LinkGrid
            links={[
              {
                href: `/counties/${seoCounty.slug}`,
                label: `Hire an appearance attorney in ${countyDisplayName(seoCounty)}`,
                description: "Courthouses, pricing, and lead time",
              },
              ...(jobMarket
                ? [
                    {
                      href: `/appearance-attorney-jobs/${jobMarket.slug}`,
                      label: `${jobMarket.label} appearance attorney jobs`,
                      description: "For attorneys: keep 100% of the posted fee",
                    },
                  ]
                : []),
            ]}
          />
        </SeoSection>
      ) : null}

      <SeoSection>
        <p className="text-sm text-navy-500">
          <Link
            href="/courtroom-directory"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            ← All counties
          </Link>
        </p>
      </SeoSection>

      <SeoCtaBand
        title="Need an attorney to cover this hearing?"
        description={`Post a ${countyLabel} appearance request. Directory lookups stay free — you only pay if matched.`}
        primaryHref={coverageHref}
        primaryLabel="Request coverage"
      />
    </MarketingShell>
  );
}
