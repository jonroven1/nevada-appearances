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
import { OpenRequestsBoard } from "@/components/seo/OpenRequestsBoard";
import { JsonLd } from "@/components/seo/JsonLd";
import { ATTORNEY_JOBS_FAQS } from "@/lib/seo/attorneyFaqs";
import { countyDisplayName, getCountyBySlug } from "@/lib/seo/counties";
import {
  breadcrumbJsonLd,
  faqPageJsonLd,
  jobPostingCollectionJsonLd,
} from "@/lib/seo/jsonld";
import { absoluteUrl, buildPageMetadata } from "@/lib/seo/site";
import { COURTHOUSE_SEO_PAGES } from "@/lib/seo/courthouses";
import {
  ASSIGNMENT_TYPES,
  getAllJobMarketSlugs,
  getJobMarketBySlug,
  JOB_MARKETS,
  JOBS_GUARANTEE,
  JOBS_PITCH,
} from "@/lib/seo/jobs";
import { getPublicOpenRequests } from "@/lib/seo/public-open-requests";

/** Refresh the live open-jobs board about every 5 minutes. */
export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getAllJobMarketSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const market = getJobMarketBySlug(slug);
  if (!market) return {};
  return buildPageMetadata({
    title: market.title,
    description: market.description,
    path: `/appearance-attorney-jobs/${market.slug}`,
    keywords: market.keywords,
  });
}

export default async function JobMarketPage({ params }: Props) {
  const { slug } = await params;
  const market = getJobMarketBySlug(slug);
  if (!market) notFound();

  const otherMarkets = JOB_MARKETS.filter((m) => m.slug !== market.slug);
  const marketCounties = market.countySlugs
    .map((countySlug) => getCountyBySlug(countySlug))
    .filter((c) => c !== undefined);
  const hiringCounty = marketCounties[0];
  const nearbyCounties = (hiringCounty?.nearbyCountySlugs ?? [])
    .filter((countySlug) => !market.countySlugs.includes(countySlug))
    .map((countySlug) => getCountyBySlug(countySlug))
    .filter((c) => c !== undefined);
  const nearbyMarkets = JOB_MARKETS.filter(
    (m) =>
      m.slug !== market.slug &&
      m.countySlugs.some(
        (cs) =>
          market.countySlugs.includes(cs) ||
          nearbyCounties.some((c) => c.slug === cs)
      )
  );

  const faqs = [
    ...(market.faqs ?? [
      {
        question: `Are there appearance attorney jobs in ${market.label}?`,
        answer: `Yes. Nevada Appearances matches ${market.name} court and deposition assignments to licensed counsel who cover that market. You join free, keep 100% of the posted fee, and accept only the work you want.`,
      },
    ]),
    {
      question: `Which courthouses generate ${market.label} appearance work?`,
      answer: `${market.venues.slice(0, 3).join("; ")}${market.venues.length > 3 ? "; and related venues nearby" : ""}. You control which areas you cover in your profile.`,
    },
    ...ATTORNEY_JOBS_FAQS.slice(1, 5),
  ];
  const pagePath = `/appearance-attorney-jobs/${market.slug}`;
  const pageUrl = absoluteUrl(pagePath);
  const localCourthouses = COURTHOUSE_SEO_PAGES.filter(
    (c) =>
      c.jobMarketSlug === market.slug ||
      market.countySlugs.includes(c.countySlug)
  );
  const openRequests = await getPublicOpenRequests({
    counties: market.countyKeys,
    limit: 8,
  });

  return (
    <MarketingShell>
      <JsonLd
        data={jobPostingCollectionJsonLd({
          name: market.heading,
          description: market.description,
          path: pagePath,
        })}
      />
      <JsonLd data={faqPageJsonLd(faqs, pageUrl)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Appearance attorney jobs", path: "/appearance-attorney-jobs" },
          { name: market.label, path: pagePath },
        ])}
      />

      <SeoHero
        eyebrow="Appearance attorney jobs"
        title={market.heading}
        description={JOBS_PITCH}
        showGuarantee
        guaranteeText={JOBS_GUARANTEE}
        primaryCta={{ href: "/signup?role=attorney", label: "Join free" }}
        secondaryCta={{
          href: "#open-jobs",
          label: `See open ${market.label} jobs`,
        }}
      />

      <SeoSection title={`${market.label} hearings open now`}>
        <div id="open-jobs" className="scroll-mt-24">
          <p className="max-w-3xl text-navy-600">
            Live open requests in {market.name}, with courthouse and posted
            fee. Case and firm names stay private until you join. First approved
            attorney to accept gets the job.
          </p>
          <div className="mt-6">
            <OpenRequestsBoard requests={openRequests} />
          </div>
          <p className="mt-4 text-sm text-navy-500">
            <Link
              href="/appearance-attorney-jobs#open-jobs"
              className="font-medium text-navy-800 underline-offset-2 hover:underline"
            >
              See open jobs across Nevada
            </Link>
          </p>
        </div>
      </SeoSection>

      <SeoSection title={`Why cover ${market.name}`} className="border-t border-navy-100">
        <p className="max-w-3xl text-navy-600">{market.intro}</p>
        {hiringCounty ? (
          <p className="mt-4 max-w-3xl text-navy-600">
            Firms hiring an{" "}
            <Link
              href={`/counties/${hiringCounty.slug}`}
              className="font-medium text-navy-800 underline-offset-2 hover:underline"
            >
              {`${market.label} appearance attorney`}
            </Link>{" "}
            post a coverage request. This page is the job listing for attorneys
            who take that work.
          </p>
        ) : null}
        <div className="mt-6">
          <BulletList items={market.whyHere} />
        </div>
      </SeoSection>

      <SeoSection title="Where assignments come up" className="border-t border-navy-100">
        <BulletList items={market.venues} />
        <p className="mt-4 text-sm text-navy-500">
          You choose which courthouses and areas you&apos;re willing to cover in
          your profile — you&apos;ll only be notified about matching work.
        </p>
        {localCourthouses.length > 0 ? (
          <div className="mt-6">
            <LinkGrid
              links={localCourthouses.map((c) => ({
                href: `/courthouse/${c.slug}`,
                label: `${c.shortName} appearance jobs`,
                description: c.address,
              }))}
            />
          </div>
        ) : null}
      </SeoSection>

      <SeoSection title="Assignment types" className="bg-navy-50/60">
        <BulletList items={[...ASSIGNMENT_TYPES]} />
      </SeoSection>

      <SeoSection title="How it works">
        <ol className="max-w-3xl space-y-4 text-navy-700">
          <li>
            <span className="font-semibold text-navy-900">1. Join free</span> —
            add your Bar number and {market.name} coverage (under 3 minutes).
          </li>
          <li>
            <span className="font-semibold text-navy-900">2. Get matching work</span>{" "}
            — open {market.label} assignments appear on your dashboard, and we
            email you when a new one posts in a county you cover. Text alerts
            are available if you opt in.
          </li>
          <li>
            <span className="font-semibold text-navy-900">3. Accept the rate</span>{" "}
            — keep 100% of the posted fee; connect Stripe when you accept your
            first job.
          </li>
          <li>
            <span className="font-semibold text-navy-900">4. Appear and get paid</span>{" "}
            — submit your appearance report to release your fee, then track payouts in Earnings.
          </li>
        </ol>
      </SeoSection>

      <SeoSection title={`${market.label} appearance attorney FAQ`} className="border-t border-navy-100">
        <FaqList faqs={faqs} />
      </SeoSection>

      {marketCounties.length > 0 || nearbyCounties.length > 0 ? (
        <SeoSection title="Courthouse details by county" className="bg-navy-50/60">
          <LinkGrid
            links={[
              ...marketCounties.map((c) => ({
                href: `/counties/${c.slug}`,
                label: `${countyDisplayName(c)} courthouses`,
                description: c.courthouses
                  .slice(0, 2)
                  .map((court) => court.name)
                  .join(" · "),
              })),
              ...nearbyMarkets.map((m) => ({
                href: `/appearance-attorney-jobs/${m.slug}`,
                label: `Nearby: ${m.label} appearance attorney jobs`,
              })),
            ]}
          />
        </SeoSection>
      ) : null}

      <SeoSection title="Other Nevada markets">
        <LinkGrid
          links={otherMarkets.map((m) => ({
            href: `/appearance-attorney-jobs/${m.slug}`,
            label: `${m.label} appearance attorney jobs`,
          }))}
        />
        <p className="mt-4 text-sm text-navy-500">
          <Link
            href="/appearance-attorney-jobs"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            View all appearance attorney jobs in Nevada
          </Link>
          {" · "}
          <Link
            href="/per-diem-attorney-nevada"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            Per diem attorney jobs Nevada
          </Link>
        </p>
      </SeoSection>

      <HireCallout
        place={hiringCounty ? countyDisplayName(hiringCounty) : market.name}
        learnMoreHref={
          hiringCounty ? `/counties/${hiringCounty.slug}` : "/court-appearance-coverage"
        }
      />

      <SeoCtaBand
        title={`Start taking ${market.label} appearance work`}
        description={JOBS_PITCH}
        primaryHref="/signup?role=attorney"
        primaryLabel="Create attorney account"
      />
    </MarketingShell>
  );
}
