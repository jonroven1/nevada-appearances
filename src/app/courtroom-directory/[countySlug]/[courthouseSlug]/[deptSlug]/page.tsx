import type { Metadata } from "next";
import { formatCountyName } from "@/lib/constants";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  MarketingShell,
  SeoCtaBand,
  SeoHero,
  SeoSection,
} from "@/components/marketing/SeoPrimitives";
import { CoverageBadge } from "@/components/directory/CoverageBadge";
import { DepartmentActions } from "@/components/directory/DepartmentActions";
import { DirectoryDisclaimer } from "@/components/directory/DirectoryDisclaimer";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  coverageRequestHref,
  formatVerifiedDate,
  getDirectoryCounty,
  getDirectoryCourthouse,
  getDirectoryDepartment,
  listDepartmentParams,
} from "@/lib/directory";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata } from "@/lib/seo/site";

type PageProps = {
  params: Promise<{
    countySlug: string;
    courthouseSlug: string;
    deptSlug: string;
  }>;
};

export async function generateStaticParams() {
  return listDepartmentParams();
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { countySlug, courthouseSlug, deptSlug } = await params;
  const county = getDirectoryCounty(countySlug);
  const courthouse = getDirectoryCourthouse(countySlug, courthouseSlug);
  const dept = getDirectoryDepartment(countySlug, courthouseSlug, deptSlug);
  if (!county || !courthouse || !dept) return {};
  return buildPageMetadata({
    title: `${dept.name} Remote Appearance | ${courthouse.name}`,
    description: `Where to join ${dept.name} at ${courthouse.name} (${formatCountyName(county.name)}), what to do first, and the official source we last verified.`,
    path: `/courtroom-directory/${countySlug}/${courthouseSlug}/${deptSlug}`,
    keywords: [
      `${dept.code} remote appearance`,
      `${courthouse.name} ${dept.code}`,
      `${county.name} virtual hearing`,
    ],
  });
}

export default async function DirectoryDepartmentPage({ params }: PageProps) {
  const { countySlug, courthouseSlug, deptSlug } = await params;
  const county = getDirectoryCounty(countySlug);
  const courthouse = getDirectoryCourthouse(countySlug, courthouseSlug);
  const dept = getDirectoryDepartment(countySlug, courthouseSlug, deptSlug);
  if (!county?.hasRemoteLink || !courthouse || !dept) notFound();

  const coverageHref = coverageRequestHref({
    county: county.name,
    courthouse: courthouse.name,
    department: dept.code,
  });

  const countyPath = `/courtroom-directory/${county.slug}`;
  const courthousePath = `${countyPath}/${courthouse.slug}`;

  return (
    <MarketingShell>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Courtroom directory", path: "/courtroom-directory" },
          { name: formatCountyName(county.name), path: countyPath },
          { name: courthouse.name, path: courthousePath },
          { name: dept.name, path: `${courthousePath}/${dept.slug}` },
        ])}
      />
      <SeoHero
        eyebrow={`${county.name} · ${courthouse.name}`}
        title={`${dept.name} remote appearance`}
        description={
          dept.judge
            ? `${dept.caseType} · ${dept.judge}`
            : dept.caseType
        }
        primaryCta={{
          href: coverageHref,
          label: "Need an attorney to cover this hearing?",
        }}
        secondaryCta={{
          href: `/courtroom-directory/${county.slug}/${courthouse.slug}`,
          label: courthouse.name,
        }}
        showGuarantee={false}
      />

      <SeoSection>
        <div className="flex flex-wrap items-center gap-3">
          <CoverageBadge
            level={county.coverageLevel}
            label={county.coverageLabel}
          />
          <span className="text-sm text-navy-500">{courthouse.address}</span>
        </div>
        <div className="mt-6">
          <DirectoryDisclaimer />
        </div>
      </SeoSection>

      <SeoSection className="border-t border-navy-100 bg-navy-50/60">
        <div className="space-y-10">
          <section>
            <h2 className="text-xl font-bold text-navy-900">1. Where do I go?</h2>
            <p className="mt-2 max-w-2xl text-navy-600">
              Use the court&apos;s official join or check-in path for this
              department.
            </p>
            <div className="mt-5">
              <DepartmentActions
                joinUrl={dept.joinUrl}
                joinLabel={dept.joinLabel}
                coverageHref={coverageHref}
                analytics={{
                  county: county.slug,
                  courthouse: courthouse.slug,
                  department: dept.slug,
                }}
              />
            </div>
          </section>

          <section>
            <h2 className="text-xl font-bold text-navy-900">
              2. What do I need to do first?
            </h2>
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-navy-700">
              {dept.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            {dept.notes ? (
              <p className="mt-4 max-w-2xl text-sm text-navy-500">{dept.notes}</p>
            ) : null}
          </section>

          <section>
            <h2 className="text-xl font-bold text-navy-900">
              3. How current is this?
            </h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-navy-100 bg-white p-4">
                <dt className="text-sm font-medium text-navy-500">
                  Official source
                </dt>
                <dd className="mt-1">
                  <a
                    href={dept.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-navy-900 underline-offset-2 hover:underline"
                  >
                    {dept.sourceLabel}
                  </a>
                </dd>
              </div>
              <div className="rounded-lg border border-navy-100 bg-white p-4">
                <dt className="text-sm font-medium text-navy-500">
                  Last verified
                </dt>
                <dd className="mt-1 font-medium text-navy-900">
                  {formatVerifiedDate(dept.lastVerified)}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </SeoSection>

      <SeoSection>
        <p className="text-sm text-navy-500">
          <Link
            href={`/courtroom-directory/${county.slug}/${courthouse.slug}`}
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            ← {courthouse.name}
          </Link>
          {" · "}
          <Link
            href={`/courtroom-directory/${county.slug}`}
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            {formatCountyName(county.name)}
          </Link>
          {" · "}
          <Link
            href="/courtroom-directory"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            All counties
          </Link>
        </p>
      </SeoSection>

      <SeoCtaBand
        title="Need an attorney to cover this hearing?"
        description="Found the department — if you still need appearance counsel, request coverage alongside this result."
        primaryHref={coverageHref}
        primaryLabel="Request coverage"
      />
    </MarketingShell>
  );
}
