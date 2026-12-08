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
import { Button } from "@/components/ui/Button";
import { PLATFORM_FEE_CENTS } from "@/lib/constants";
import {
  COUNTY_SEO_PAGES,
  countyDisplayName,
  getAllCountySlugs,
  getCountyBySlug,
} from "@/lib/seo/counties";
import { COURTHOUSE_SEO_PAGES } from "@/lib/seo/courthouses";
import { HEARING_SEO_PAGES } from "@/lib/seo/hearings";
import { getJobMarketForCounty } from "@/lib/seo/jobs";
import { breadcrumbJsonLd, faqPageJsonLd, serviceJsonLd } from "@/lib/seo/jsonld";
import { getPublicOpenRequests } from "@/lib/seo/public-open-requests";
import { absoluteUrl, buildPageMetadata } from "@/lib/seo/site";
import { formatCurrency } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getAllCountySlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const county = getCountyBySlug(slug);
  if (!county) return {};
  return buildPageMetadata({
    title: county.title,
    description: county.description,
    path: `/counties/${county.slug}`,
    keywords: [
      `hire appearance attorney ${county.name}`,
      `${county.name} appearance attorney`,
      `${county.countyKey} appearance counsel`,
      `${county.name} court appearance coverage`,
      `${county.name} deposition coverage`,
    ],
  });
}

export default async function CountyPage({ params }: Props) {
  const { slug } = await params;
  const county = getCountyBySlug(slug);
  if (!county) notFound();

  const displayName = countyDisplayName(county);
  const nearbyCounties = (county.nearbyCountySlugs ?? [])
    .map((nearbySlug) => getCountyBySlug(nearbySlug))
    .filter((c) => c !== undefined);
  const otherCounties = COUNTY_SEO_PAGES.filter(
    (c) =>
      c.slug !== county.slug && !nearbyCounties.some((n) => n.slug === c.slug)
  ).slice(0, 6);
  const jobMarket = getJobMarketForCounty(county.slug);
  const recruitment = county.attorneyRecruitment;
  const jobsHref = jobMarket
    ? `/appearance-attorney-jobs/${jobMarket.slug}`
    : "/appearance-attorney-jobs";
  const recruitmentCourthouses = COURTHOUSE_SEO_PAGES.filter(
    (c) => c.countySlug === county.slug
  );
  const openRequests = await getPublicOpenRequests({
    county: county.countyKey,
    limit: 8,
  });
  const bookingFee = formatCurrency(PLATFORM_FEE_CENTS);
  const faqs = [
    {
      question: `How much does it cost to hire an appearance attorney in ${displayName}?`,
      answer: `Typical ${displayName} attorney fees: ${county.pricingRange}. You pick the attorney fee when you post (minimum, recommended, or better-offer tier). A flat ${bookingFee} booking fee plus card processing is added, and nothing is charged until an attorney accepts.`,
    },
    {
      question: `How quickly can I get ${displayName} coverage?`,
      answer: `${county.leadTime} Attorneys who cover ${displayName} are notified as soon as you post.`,
    },
    {
      question: "When is my card charged?",
      answer:
        "Only when an attorney accepts your request. Your card is saved when you post; if no attorney accepts by your deadline, the request expires and you pay nothing.",
    },
    ...county.faqs,
  ];
  const pagePath = `/counties/${county.slug}`;
  const courthouseRecruitmentFor = (court: { name: string; courthouseSeoSlug?: string }) =>
    court.courthouseSeoSlug
      ? recruitmentCourthouses.find((c) => c.slug === court.courthouseSeoSlug)
      : recruitmentCourthouses.find(
          (c) =>
            court.name.toLowerCase().includes(c.shortName.toLowerCase()) ||
            c.name.toLowerCase().includes(court.name.toLowerCase())
        );

  return (
    <MarketingShell>
      <JsonLd
        data={serviceJsonLd({
          name: `Appearance attorney coverage in ${displayName}`,
          description: county.description,
          path: pagePath,
          serviceType: "Court appearance and deposition coverage",
          areaServed: displayName,
        })}
      />
      <JsonLd data={faqPageJsonLd(faqs, absoluteUrl(pagePath))} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Counties", path: "/counties" },
          { name: displayName, path: pagePath },
        ])}
      />

      <SeoHero
        eyebrow={`${county.name} appearance attorneys`}
        title={`Hire an appearance attorney in ${displayName}`}
        description={county.intro}
        primaryCta={{
          href: "/signup?role=firm",
          label: `Hire in ${displayName}`,
        }}
        secondaryCta={
          recruitment
            ? { href: "/signup?role=attorney", label: "Attorneys: join free" }
            : { href: "/appearance-attorney-pricing", label: "Pricing overview" }
        }
      />

      <SeoSection>
        <ul className="grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "Price",
              body: `${county.pricingRange}. Flat ${bookingFee} booking fee.`,
            },
            {
              title: "Speed",
              body: `Post in about two minutes. ${displayName} attorneys are notified immediately; same-day requests are common.`,
            },
            {
              title: "Pay only when matched",
              body: "Your card is charged only when an attorney accepts. No match by your deadline? No charge.",
            },
          ].map((item) => (
            <li
              key={item.title}
              className="rounded-lg border border-navy-100 bg-white p-4"
            >
              <p className="font-semibold text-navy-900">{item.title}</p>
              <p className="mt-1 text-sm text-navy-600">{item.body}</p>
            </li>
          ))}
        </ul>
      </SeoSection>

      <SeoSignupStrip
        role="firm"
        title={`Hire in ${displayName}`}
        description="Post your hearing or deposition in under two minutes. Matched Nevada counsel — only pay if matched."
        requests={openRequests}
        requestsTitle={`Open ${county.name} requests`}
      />

      {recruitment ? (
        <SeoSection
          title={`For attorneys: take ${displayName} appearances`}
          className="border-t border-navy-100"
        >
          <ul className="grid gap-4 md:grid-cols-3">
            {[
              { title: "Recent demand", body: recruitment.demand },
              {
                title: "How pay works",
                body: `You keep 100% of the posted fee. The firm pays the ${bookingFee} booking fee plus card processing, charged only when you accept. You connect Stripe on your first accept, and your payout is released after you appear and submit your appearance report.`,
              },
              { title: "Remote vs. in person", body: recruitment.remoteVsInPerson },
            ].map((item) => (
              <li
                key={item.title}
                className="rounded-lg border border-navy-100 bg-white p-4"
              >
                <p className="font-semibold text-navy-900">{item.title}</p>
                <p className="mt-1 text-sm text-navy-600">{item.body}</p>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/signup?role=attorney">
              <Button size="lg">Join as an appearance attorney</Button>
            </Link>
            <Link href="/signup?role=firm">
              <Button variant="outline" size="lg">
                Firms: post a hearing
              </Button>
            </Link>
          </div>
          <p className="mt-4 text-sm text-navy-500">
            See open work and courthouse details on{" "}
            <Link
              href={jobsHref}
              className="font-medium text-navy-800 underline-offset-2 hover:underline"
            >
              {jobMarket
                ? `${jobMarket.label} appearance attorney jobs`
                : "appearance attorney jobs"}
            </Link>
            .
          </p>
        </SeoSection>
      ) : null}

      <SeoSection title="Courthouses we commonly cover">
        <ul className="grid gap-4 md:grid-cols-2">
          {county.courthouses.map((court) => {
            const recruitment = courthouseRecruitmentFor(court);
            return (
              <li
                key={court.name}
                className="rounded-lg border border-navy-100 bg-white p-4"
              >
                <p className="font-semibold text-navy-900">
                  {recruitment ? (
                    <Link
                      href={`/courthouse/${recruitment.slug}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {court.name}
                    </Link>
                  ) : (
                    court.name
                  )}
                </p>
                <p className="mt-1 text-sm text-navy-600">{court.address}</p>
                {court.notes ? (
                  <p className="mt-2 text-sm text-navy-500">{court.notes}</p>
                ) : null}
                {recruitment ? (
                  <p className="mt-2 text-sm">
                    <Link
                      href={`/courthouse/${recruitment.slug}`}
                      className="font-medium text-navy-800 underline-offset-2 hover:underline"
                    >
                      Become an appearance attorney here →
                    </Link>
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-sm text-navy-500">
          Always confirm the department and address on your notice of hearing —
          facilities and department assignments change.
        </p>
      </SeoSection>

      <SeoSection title="Hearing types" className="border-t border-navy-100">
        <div className="grid gap-8 md:grid-cols-2">
          <BulletList items={county.hearingTypes} />
          <div>
            <h3 className="font-semibold text-navy-900">Browse by proceeding</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {HEARING_SEO_PAGES.slice(0, 8).map((h) => (
                <li key={h.slug}>
                  <Link
                    href={`/hearings/${h.slug}`}
                    className="text-navy-700 underline-offset-2 hover:underline"
                  >
                    {h.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </SeoSection>

      <SeoSection title="Expected pricing & lead time" className="bg-navy-50/60">
        <div className="grid gap-8 md:grid-cols-2">
          <div>
            <h3 className="font-semibold text-navy-900">Pricing</h3>
            <p className="mt-2 text-navy-600">{county.pricingNote}</p>
            <p className="mt-3 text-sm font-medium text-gold-600">
              {county.pricingRange}
            </p>
            <p className="mt-3 text-sm text-navy-500">
              Live quotes appear when you post.{" "}
              <Link
                href="/appearance-attorney-pricing"
                className="font-medium text-navy-800 underline-offset-2 hover:underline"
              >
                How pricing works
              </Link>
              .
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-navy-900">Lead time</h3>
            <p className="mt-2 text-navy-600">{county.leadTime}</p>
            <p className="mt-3 text-sm text-navy-500">
              Need it today? See{" "}
              <Link
                href="/last-minute-appearance-attorney"
                className="font-medium text-navy-800 underline-offset-2 hover:underline"
              >
                last-minute coverage
              </Link>
              .
            </p>
          </div>
        </div>
      </SeoSection>

      <SeoSection title="Local coverage details">
        <BulletList items={county.localCoverage} />
        <p className="mt-4 text-sm text-navy-500">
          Nevada attorneys covering this market: see{" "}
          <Link
            href={jobsHref}
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            {jobMarket
              ? `${jobMarket.label} appearance attorney jobs`
              : "appearance attorney jobs"}
          </Link>{" "}
          and{" "}
          <Link
            href="/per-diem-attorney-nevada"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            per diem attorney Nevada
          </Link>
          .
        </p>
      </SeoSection>

      <SeoSection title={`Hiring in ${displayName}: FAQ`} className="border-t border-navy-100">
        <FaqList faqs={faqs} />
      </SeoSection>

      {nearbyCounties.length > 0 ? (
        <SeoSection title="Nearby counties" className="bg-navy-50/60">
          <LinkGrid
            links={nearbyCounties.flatMap((c) => {
              const market = getJobMarketForCounty(c.slug);
              return [
                {
                  href: `/counties/${c.slug}`,
                  label: `Hire an appearance attorney in ${countyDisplayName(c)}`,
                  description: c.courthouses[0]?.address,
                },
                ...(market && market.slug !== jobMarket?.slug
                  ? [
                      {
                        href: `/appearance-attorney-jobs/${market.slug}`,
                        label: `${market.label} appearance attorney jobs`,
                        description: "For attorneys",
                      },
                    ]
                  : []),
              ];
            })}
          />
        </SeoSection>
      ) : null}

      <SeoSection title="Other Nevada counties">
        <LinkGrid
          links={[
            ...otherCounties.map((c) => ({
              href: `/counties/${c.slug}`,
              label: c.name,
            })),
            { href: "/counties", label: "All counties" },
          ]}
        />
      </SeoSection>

      <SeoCtaBand
        title={`Hire an appearance attorney in ${displayName}`}
        description="Post your hearing or deposition. Matched Nevada counsel — only pay if matched."
        secondaryHref={recruitment ? "/signup?role=attorney" : jobsHref}
        secondaryLabel={
          recruitment ? "Attorneys: join free" : "Attorneys: find paid assignments"
        }
      />
    </MarketingShell>
  );
}
