import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BulletList,
  FaqList,
  LinkGrid,
  MarketingShell,
  SeoCtaBand,
  SeoHero,
  SeoSection,
} from "@/components/marketing/SeoPrimitives";
import { JsonLd } from "@/components/seo/JsonLd";
import { SeoSignupStrip } from "@/components/seo/SeoSignupStrip";
import { APP_NAME, formatCountyName } from "@/lib/constants";
import { getCountyByKey } from "@/lib/seo/counties";
import {
  breadcrumbJsonLd,
  faqPageJsonLd,
  governmentOfficeJsonLd,
  jobPostingCollectionJsonLd,
} from "@/lib/seo/jsonld";
import { getPublicOpenRequests } from "@/lib/seo/public-open-requests";
import { absoluteUrl, buildPageMetadata } from "@/lib/seo/site";
import {
  HEARING_REP_FAQS,
  HEARING_REP_PITCH,
  WC_ASSIGNMENT_TYPES,
  WC_VENUES,
  getAllWcVenueSlugs,
  getWcVenueBySlug,
} from "@/lib/seo/wc-hearings";

/** Refresh the live open-hearings list about every 5 minutes. */
export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getAllWcVenueSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const venue = getWcVenueBySlug(slug);
  if (!venue) return {};
  return buildPageMetadata({
    title: venue.title,
    description: venue.description,
    path: `/workers-compensation-hearing-representative/${venue.slug}`,
    keywords: venue.keywords,
  });
}

export default async function WcVenuePage({ params }: Props) {
  const { slug } = await params;
  const venue = getWcVenueBySlug(slug);
  if (!venue) notFound();

  const otherVenues = WC_VENUES.filter((v) => v.slug !== venue.slug);
  const openRequests = await getPublicOpenRequests({
    counties: venue.counties,
    hearingTypeIncludes: "Workers' comp",
    limit: 6,
  });
  const faqs = [
    {
      question: `Can I get workers' comp hearing coverage in ${venue.city}?`,
      answer: `Yes. Firms post ${venue.city} Hearing Officer and Appeals Officer matters — hearings, settlement conferences, and status conferences — and Nevada-licensed attorneys who cover the area accept them. The firm's card is charged only when an attorney accepts.`,
    },
    {
      question: `Are there appearance jobs at the ${venue.name}?`,
      answer: `Yes. ${APP_NAME} matches workers' compensation appearance requests at the ${venue.city} office to Nevada-licensed attorneys who cover nearby counties. You join free, review the offered rate, and accept only the work you want.`,
    },
    {
      question: `Where is the ${venue.name}?`,
      answer: `Hearing Officers: ${venue.address}, ${venue.phone}. Appeals Officers: ${venue.appealsAddress}, ${venue.appealsPhone}. Confirm the suite on the notice of hearing.`,
    },
    ...HEARING_REP_FAQS.slice(2, 5).filter((f) => !f.question.startsWith("Where are")),
  ];
  const countyLinks = venue.counties.flatMap((countyName) => {
    const seoCounty = getCountyByKey(countyName);
    return seoCounty
      ? [
          {
            href: `/counties/${seoCounty.slug}`,
            label: `Appearance attorneys in ${formatCountyName(countyName)}`,
            description: "Court coverage, pricing, and lead time",
          },
        ]
      : [];
  });
  const pagePath = `/workers-compensation-hearing-representative/${venue.slug}`;
  const pageUrl = absoluteUrl(pagePath);
  const countyList =
    venue.counties.length === 1
      ? formatCountyName(venue.counties[0])
      : `${venue.counties.slice(0, -1).join(", ")} and ${venue.counties.at(-1)}`;

  return (
    <MarketingShell>
      <JsonLd
        data={jobPostingCollectionJsonLd({
          name: venue.heading,
          description: venue.description,
          path: pagePath,
          occupationName: "Workers' Compensation Appearance Attorney",
          occupationDescription:
            "Nevada-licensed attorney covering workers' compensation hearings before the Nevada Hearings Division.",
        })}
      />
      <JsonLd data={faqPageJsonLd(faqs, pageUrl)} />
      <JsonLd
        data={governmentOfficeJsonLd({
          name: venue.name,
          city: venue.city,
          address: venue.address,
          path: pagePath,
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          {
            name: "Workers' comp hearing jobs",
            path: "/workers-compensation-hearing-representative",
          },
          { name: venue.name, path: pagePath },
        ])}
      />

      <SeoHero
        eyebrow={`${venue.region} · Nevada Hearings Division`}
        title={venue.heading}
        description={HEARING_REP_PITCH}
        showGuarantee={false}
        primaryCta={{
          href: "/signup?role=attorney",
          label: `Join free — cover ${venue.city} hearings`,
        }}
        secondaryCta={{
          href: "/signup?role=firm",
          label: `Need ${venue.city} workers' comp coverage?`,
        }}
      />

      <SeoSignupStrip
        role="attorney"
        title={`Take ${venue.city} workers' comp appearances — keep 100% of the fee`}
        description={`Create a free attorney account, add ${formatCountyName(venue.counties[0])} and workers' compensation to your profile, and we'll email you when a matching ${venue.city} hearing posts. Firms needing coverage in ${venue.city} can post a request instead.`}
        requests={openRequests}
        requestsTitle={`Open ${venue.city} workers' comp hearings`}
      />

      <SeoSection title={`Why cover the ${venue.name}`}>
        <p className="max-w-3xl text-navy-600">{venue.intro}</p>
        <p className="mt-4 max-w-3xl text-navy-600">{venue.localGuide}</p>
        <div className="mt-6">
          <BulletList items={venue.whyHere} />
        </div>
      </SeoSection>

      <SeoSection title="Hearing location" className="border-t border-navy-100">
        <p className="font-semibold text-navy-900">Hearing Officers</p>
        <p className="mt-1 text-navy-600">
          {venue.address} · {venue.phone}
        </p>
        <p className="mt-4 font-semibold text-navy-900">Appeals Officers</p>
        <p className="mt-1 text-navy-600">
          {venue.appealsAddress} · {venue.appealsPhone}
        </p>
        <p className="mt-3 text-sm text-navy-500">
          Set your profile counties to include {countyList} so matching
          workers&apos; compensation requests can reach you.
        </p>
      </SeoSection>

      {countyLinks.length > 0 ? (
        <SeoSection
          title={`Courts in the ${venue.region} service area`}
          className="border-t border-navy-100"
        >
          <p className="mb-6 max-w-3xl text-navy-600">
            Many workers&apos; compensation attorneys also cover civil
            calendars. These county pages cover the district and justice courts
            in the same area.
          </p>
          <LinkGrid links={countyLinks.slice(0, 9)} />
        </SeoSection>
      ) : null}

      <SeoSection title="Assignment types" className="bg-navy-50/60">
        <BulletList items={[...WC_ASSIGNMENT_TYPES]} />
      </SeoSection>

      <SeoSection title="How it works">
        <ol className="max-w-3xl space-y-4 text-navy-700">
          <li>
            <span className="font-semibold text-navy-900">1. Join free</span> —
            add your State Bar of Nevada number, {venue.city}-area coverage
            counties, workers&apos; compensation, and payout details.
          </li>
          <li>
            <span className="font-semibold text-navy-900">2. Browse matching work</span>{" "}
            — open assignments for this office appear on your attorney dashboard.
          </li>
          <li>
            <span className="font-semibold text-navy-900">3. Accept the rate</span>{" "}
            — see your payout, confirm the office and officer, skip the rest.
          </li>
          <li>
            <span className="font-semibold text-navy-900">4. Appear and get paid</span>{" "}
            — cover the hearing, submit your appearance report, and track payouts in Earnings.
          </li>
        </ol>
      </SeoSection>

      <SeoSection title={`${venue.name} FAQ`} className="border-t border-navy-100">
        <FaqList faqs={faqs} />
      </SeoSection>

      <SeoSection title="Other Nevada workers' comp hearing offices">
        <LinkGrid
          links={otherVenues.map((v) => ({
            href: `/workers-compensation-hearing-representative/${v.slug}`,
            label: v.name,
          }))}
        />
        <p className="mt-4 text-sm text-navy-500">
          <Link
            href="/workers-compensation-hearing-representative"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            Why workers&apos; comp attorneys join
          </Link>
          {" · "}
          <Link
            href="/hearings/workers-compensation"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            Hire workers&apos; comp coverage
          </Link>
        </p>
      </SeoSection>

      <SeoCtaBand
        title={`Start taking ${venue.city} workers' comp appearance work`}
        description={HEARING_REP_PITCH}
        primaryHref="/signup?role=attorney"
        primaryLabel="Create attorney account"
      />
    </MarketingShell>
  );
}
