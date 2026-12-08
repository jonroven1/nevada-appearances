import type { Metadata } from "next";
import { formatCountyName } from "@/lib/constants";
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
import {
  CourthouseAtAGlance,
  CourthouseDepartments,
  CourthouseFaq,
  CourthouseFilingAndRemote,
  CourthouseLogistics,
  CourthouseSources,
  NeedAppearanceAttorneyCallout,
} from "@/components/directory/CourthouseProfileSections";
import { DirectoryDisclaimer } from "@/components/directory/DirectoryDisclaimer";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  coverageRequestHref,
  formatVerifiedDate,
  getDepartmentsForCourthouse,
  getDirectoryCounty,
  getDirectoryCourthouse,
  listCourthouseParams,
} from "@/lib/directory";
import { getCourthouseProfile } from "@/lib/directory/courthouse-profiles";
import {
  parseDirectoryAddress,
  relatedLinksForCourthouse,
} from "@/lib/directory/related";
import { getHearingBySlug } from "@/lib/seo/hearings";
import {
  breadcrumbJsonLd,
  courthouseJsonLd,
  faqPageJsonLd,
} from "@/lib/seo/jsonld";
import { absoluteUrl, buildPageMetadata } from "@/lib/seo/site";

type PageProps = {
  params: Promise<{ countySlug: string; courthouseSlug: string }>;
};

export async function generateStaticParams() {
  return listCourthouseParams();
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { countySlug, courthouseSlug } = await params;
  const county = getDirectoryCounty(countySlug);
  const courthouse = getDirectoryCourthouse(countySlug, courthouseSlug);
  if (!county || !courthouse) return {};
  const path = `/courtroom-directory/${countySlug}/${courthouseSlug}`;
  const profile = getCourthouseProfile(countySlug, courthouseSlug);
  if (profile) {
    return buildPageMetadata({
      title: profile.seoTitle,
      description: profile.seoDescription,
      path,
      keywords: [
        profile.displayName,
        `${profile.displayName} hours`,
        `${profile.displayName} parking`,
        `${profile.displayName} appearance attorney`,
        `${formatCountyName(county.name)} court appearance attorney`,
      ],
    });
  }
  return buildPageMetadata({
    title: `${courthouse.name} Remote Appearances | ${formatCountyName(county.name)}`,
    description: `Remote appearance instructions for ${courthouse.name} (${courthouse.address}) in ${formatCountyName(county.name)}, plus nearby courts and on-demand appearance attorneys.`,
    path,
  });
}

export default async function DirectoryCourthousePage({ params }: PageProps) {
  const { countySlug, courthouseSlug } = await params;
  const county = getDirectoryCounty(countySlug);
  const courthouse = getDirectoryCourthouse(countySlug, courthouseSlug);
  if (!county?.hasRemoteLink || !courthouse) notFound();

  const profile = getCourthouseProfile(countySlug, courthouseSlug);
  const departments = getDepartmentsForCourthouse(countySlug, courthouseSlug);
  const coverageHref = coverageRequestHref({
    county: county.name,
    courthouse: courthouse.name,
  });
  const pagePath = `/courtroom-directory/${county.slug}/${courthouse.slug}`;
  const related = relatedLinksForCourthouse(county.slug, courthouse.slug);
  const parsedAddress = profile
    ? {
        streetAddress: profile.streetAddress,
        city: profile.city,
        postalCode: profile.postalCode,
      }
    : parseDirectoryAddress(courthouse.address);
  const hearingLinks = (profile?.hearingSlugs ?? []).flatMap((slug) => {
    const hearing = getHearingBySlug(slug);
    return hearing
      ? [{ href: `/hearings/${hearing.slug}`, label: `${hearing.name} appearance attorney` }]
      : [];
  });
  const recruitmentHref = profile?.recruitmentSlug
    ? `/courthouse/${profile.recruitmentSlug}`
    : undefined;

  return (
    <MarketingShell>
      {parsedAddress ? (
        <JsonLd
          data={courthouseJsonLd({
            name: courthouse.name,
            path: pagePath,
            ...parsedAddress,
            telephone: profile?.phoneLabel ? undefined : profile?.phone,
            openingHours: profile?.openingHours,
            officialUrl: profile?.officialUrl,
            courtName: profile?.courtName ?? courthouse.name,
          })}
        />
      ) : null}
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Courtroom directory", path: "/courtroom-directory" },
          { name: formatCountyName(county.name), path: `/courtroom-directory/${county.slug}` },
          { name: courthouse.name, path: pagePath },
        ])}
      />
      {profile ? (
        <JsonLd data={faqPageJsonLd(profile.faqs, absoluteUrl(pagePath))} />
      ) : null}

      <SeoHero
        eyebrow={`${formatCountyName(county.name)} courts`}
        title={profile?.heading ?? `${courthouse.name} remote appearances`}
        description={
          profile?.intro ??
          (departments.length > 0
            ? `Department-level civil links for ${courthouse.name}. Each department page covers join/check-in, pre-hearing steps, and source currency.`
            : county.workflowSummary)
        }
        primaryCta={{
          href: coverageHref,
          label: "Need an appearance attorney here?",
        }}
        secondaryCta={{
          href: `/courtroom-directory/${county.slug}`,
          label: `All ${formatCountyName(county.name)} courts`,
        }}
        showGuarantee={false}
      />

      {profile ? (
        <>
          <SeoSection>
            <CourthouseAtAGlance profile={profile} />
          </SeoSection>
          <SeoSection
            title={`${profile.displayName} departments`}
            className="border-t border-navy-100 bg-navy-50/60"
          >
            <CourthouseDepartments profile={profile} />
          </SeoSection>
          <SeoSection title="Parking & getting there">
            <CourthouseLogistics profile={profile} />
          </SeoSection>
          <SeoSection
            title="Remote appearances & e-filing"
            className="border-t border-navy-100"
          >
            <CourthouseFilingAndRemote profile={profile} />
          </SeoSection>
          <NeedAppearanceAttorneyCallout
            courthouseName={profile.displayName}
            coverageHref={coverageHref}
            recruitmentHref={recruitmentHref}
          />
        </>
      ) : null}

      <SeoSection
        title={profile ? "Remote appearance links" : undefined}
        className={profile ? "border-t border-navy-100" : ""}
      >
        <div className="flex flex-wrap items-center gap-3">
          <CoverageBadge
            level={county.coverageLevel}
            label={county.coverageLabel}
          />
          {profile ? null : (
            <span className="text-sm text-navy-500">{courthouse.address}</span>
          )}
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
        <p className="mt-4 text-sm text-navy-500">
          Source:{" "}
          <a
            href={county.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline-offset-2 hover:underline"
          >
            {county.sourceLabel}
          </a>
          {" · "}
          Last verified {formatVerifiedDate(county.lastVerified)}
        </p>
      </SeoSection>

      {departments.length > 0 ? (
        <SeoSection
          title="Department remote-appearance pages"
          className="border-t border-navy-100 bg-navy-50/60"
        >
          <LinkGrid
            links={departments.map((d) => ({
              href: `/courtroom-directory/${county.slug}/${courthouse.slug}/${d.slug}`,
              label: d.name,
              description: d.judge
                ? `${d.caseType} · ${d.judge}`
                : d.caseType,
            }))}
          />
        </SeoSection>
      ) : profile ? null : (
        <SeoSection
          title="What to do"
          className="border-t border-navy-100 bg-navy-50/60"
        >
          <ol className="list-decimal space-y-2 pl-5 text-navy-700">
            <li>Confirm the department on your hearing notice.</li>
            <li>Open the county&apos;s official remote-appearance instructions.</li>
            <li>
              If the court sends a link with the notice, use that link on the
              hearing date.
            </li>
          </ol>
        </SeoSection>
      )}

      {profile ? <CourthouseFaq profile={profile} /> : null}

      {related.nearby.length > 0 || profile?.nearbyText?.length ? (
        <SeoSection title="Nearby & related courts" className="border-t border-navy-100">
          {related.nearby.length > 0 ? <LinkGrid links={related.nearby} /> : null}
          {profile?.nearbyText?.length ? (
            <ul className="mt-4 space-y-1 text-sm text-navy-600">
              {profile.nearbyText.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
        </SeoSection>
      ) : null}

      {related.siblings.length > 0 ? (
        <SeoSection title={`Other ${formatCountyName(county.name)} courts`}>
          <LinkGrid links={related.siblings} />
        </SeoSection>
      ) : null}

      {related.wc.length > 0 ? (
        <SeoSection
          title={`Workers' compensation hearings for ${formatCountyName(county.name)}`}
          className="border-t border-navy-100"
        >
          <LinkGrid links={related.wc} />
        </SeoSection>
      ) : null}

      <SeoSection
        title="Appearance attorney coverage"
        className="border-t border-navy-100 bg-navy-50/60"
      >
        <LinkGrid links={[...related.more, ...hearingLinks]} />
        <p className="mt-4 text-sm text-navy-500">
          <Link
            href="/courtroom-directory"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            All Nevada counties
          </Link>
        </p>
      </SeoSection>

      {profile ? <CourthouseSources profile={profile} /> : null}

      <SeoCtaBand
        title={
          profile
            ? `Book court appearance coverage at ${profile.displayName}`
            : `Need an appearance attorney at ${courthouse.name}?`
        }
        description="Directory lookups stay free. Post a coverage request when you need appearance counsel — or join as counsel and keep 100% of the posted fee."
        primaryHref={coverageHref}
        primaryLabel="Post an appearance request"
        secondaryHref="/signup?role=attorney"
        secondaryLabel="Become an appearance attorney"
      />
    </MarketingShell>
  );
}
