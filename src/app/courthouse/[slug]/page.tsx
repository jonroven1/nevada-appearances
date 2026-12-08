import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BulletList,
  FaqList,
  HireCallout,
  LinkGrid,
  MarketingShell,
  SeoCtaBand,
  SeoHero,
  SeoSection,
} from "@/components/marketing/SeoPrimitives";
import { countySlugFromName, getDirectoryCounty } from "@/lib/directory";
import { getCourthouseProfileByRecruitmentSlug } from "@/lib/directory/courthouse-profiles";
import { countyDisplayName } from "@/lib/seo/counties";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  breadcrumbJsonLd,
  faqPageJsonLd,
  governmentOfficeJsonLd,
  jobPostingCollectionJsonLd,
} from "@/lib/seo/jsonld";
import {
  COURTHOUSE_SEO_PAGES,
  getAllCourthouseSeoSlugs,
  getCourthouseSeoBySlug,
} from "@/lib/seo/courthouses";
import { JOBS_GUARANTEE, JOBS_PITCH } from "@/lib/seo/jobs";
import { absoluteUrl, buildPageMetadata } from "@/lib/seo/site";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getAllCourthouseSeoSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const courthouse = getCourthouseSeoBySlug(slug);
  if (!courthouse) return {};
  return buildPageMetadata({
    title: courthouse.title,
    description: courthouse.description,
    path: `/courthouse/${courthouse.slug}`,
    keywords: courthouse.keywords,
  });
}

export default async function CourthouseRecruitmentPage({ params }: Props) {
  const { slug } = await params;
  const courthouse = getCourthouseSeoBySlug(slug);
  if (!courthouse) notFound();

  const pagePath = `/courthouse/${courthouse.slug}`;
  const countyName = countyDisplayName({ name: courthouse.county });
  const pageUrl = absoluteUrl(pagePath);
  const directoryCounty = getDirectoryCounty(countySlugFromName(courthouse.county));
  const directoryHref = directoryCounty?.hasRemoteLink
    ? `/courtroom-directory/${directoryCounty.slug}`
    : "/courtroom-directory";
  const profile = getCourthouseProfileByRecruitmentSlug(courthouse.slug);
  const guideHref = profile
    ? `/courtroom-directory/${profile.countySlug}/${profile.courthouseSlug}`
    : undefined;
  const others = COURTHOUSE_SEO_PAGES.filter((c) => c.slug !== courthouse.slug);
  const otherCourthouses = [
    ...others.filter((c) => c.countySlug === courthouse.countySlug),
    ...others.filter((c) => c.countySlug !== courthouse.countySlug),
  ].slice(0, 8);
  const faqs = [
    ...courthouse.faqs,
    {
      question: "How much do I keep of the posted fee?",
      answer:
        "100%. The hiring firm sets the attorney fee and pays a separate flat booking fee. Nothing is taken from your posted fee.",
    },
  ];

  return (
    <MarketingShell>
      <JsonLd
        data={jobPostingCollectionJsonLd({
          name: courthouse.heading,
          description: courthouse.description,
          path: pagePath,
        })}
      />
      <JsonLd
        data={governmentOfficeJsonLd({
          name: courthouse.name,
          city: courthouse.city,
          address: courthouse.address,
          path: pagePath,
          type: "Courthouse",
        })}
      />
      <JsonLd data={faqPageJsonLd(faqs, pageUrl)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Appearance attorney jobs", path: "/appearance-attorney-jobs" },
          { name: courthouse.shortName, path: pagePath },
        ])}
      />

      <SeoHero
        eyebrow={`${courthouse.county} County`}
        title={courthouse.heading}
        description={JOBS_PITCH}
        showGuarantee
        guaranteeText={JOBS_GUARANTEE}
        primaryCta={{
          href: "/signup?role=attorney",
          label: "Become an appearance attorney",
        }}
        secondaryCta={{
          href: `/appearance-attorney-jobs/${courthouse.jobMarketSlug}`,
          label: `${courthouse.county} jobs`,
        }}
      />

      <SeoSection title={`Why cover ${courthouse.shortName}`}>
        <p className="max-w-3xl text-navy-600">{courthouse.intro}</p>
        <p className="mt-3 text-sm text-navy-500">
          {courthouse.address}
          {guideHref ? (
            <>
              {" · "}
              <Link
                href={guideHref}
                className="font-medium text-navy-800 underline-offset-2 hover:underline"
              >
                {courthouse.shortName} hours, parking & departments
              </Link>
            </>
          ) : null}
        </p>
        <div className="mt-6">
          <BulletList items={courthouse.whyHere} />
        </div>
      </SeoSection>

      <SeoSection
        title="Common assignments here"
        className="border-t border-navy-100 bg-navy-50/60"
      >
        <BulletList items={courthouse.commonWork} />
      </SeoSection>

      <SeoSection title="How getting paid works">
        <ol className="max-w-3xl space-y-4 text-navy-700">
          <li>
            <span className="font-semibold text-navy-900">1. Join free</span> —
            name, phone, State Bar of Nevada number, and counties (under 3 minutes).
          </li>
          <li>
            <span className="font-semibold text-navy-900">2. See live work</span>{" "}
            — browse open {courthouse.shortName} and {courthouse.county}{" "}
            requests on your dashboard; email alerts when new ones post.
          </li>
          <li>
            <span className="font-semibold text-navy-900">3. Accept the fee</span>{" "}
            — keep 100% of the posted fee; connect Stripe only on your first
            accept.
          </li>
          <li>
            <span className="font-semibold text-navy-900">4. Appear and get paid</span>{" "}
            — submit the appearance report and your fee releases through Stripe.
          </li>
        </ol>
      </SeoSection>

      <SeoSection title={`${courthouse.shortName} FAQ`} className="border-t border-navy-100">
        <FaqList faqs={faqs} />
      </SeoSection>

      <SeoSection title="Related pages">
        <LinkGrid
          links={[
            {
              href: `/appearance-attorney-jobs/${courthouse.jobMarketSlug}`,
              label: `${courthouse.county} appearance attorney jobs`,
            },
            {
              href: `/counties/${courthouse.countySlug}`,
              label: `Hire an appearance attorney in ${countyName}`,
            },
            {
              href: "/how-much-do-appearance-attorneys-make",
              label: "Nevada appearance attorney rates",
            },
            ...(guideHref
              ? [
                  {
                    href: guideHref,
                    label: `${courthouse.name} guide: hours, parking & departments`,
                  },
                ]
              : []),
            ...otherCourthouses.map((c) => ({
              href: `/courthouse/${c.slug}`,
              label: `${c.shortName} appearance jobs`,
            })),
          ]}
        />
        <p className="mt-4 text-sm text-navy-500">
          Need remote appearance instructions for this courthouse? See the{" "}
          <Link
            href={directoryHref}
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            {directoryCounty?.hasRemoteLink
              ? `${courthouse.county} County courtroom directory`
              : "courtroom directory"}
          </Link>
          .
        </p>
      </SeoSection>

      <HireCallout
        place={countyName}
        learnMoreHref={`/counties/${courthouse.countySlug}`}
      />

      <SeoCtaBand
        title={`Become an appearance attorney for ${courthouse.shortName}`}
        description={JOBS_PITCH}
        primaryHref="/signup?role=attorney"
        primaryLabel="Join free"
        secondaryHref="/appearance-attorney-jobs"
        secondaryLabel="See all open jobs"
      />
    </MarketingShell>
  );
}
