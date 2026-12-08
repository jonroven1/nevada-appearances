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
import { getDirectoryCourthouse } from "@/lib/directory";
import { COUNTY_SEO_PAGES } from "@/lib/seo/counties";
import {
  getAllHearingSlugs,
  getHearingBySlug,
  HEARING_SEO_PAGES,
} from "@/lib/seo/hearings";
import { getPublicOpenRequests } from "@/lib/seo/public-open-requests";
import { breadcrumbJsonLd, faqPageJsonLd, serviceJsonLd } from "@/lib/seo/jsonld";
import { absoluteUrl, buildPageMetadata } from "@/lib/seo/site";
import { WC_VENUES } from "@/lib/seo/wc-hearings";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getAllHearingSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const hearing = getHearingBySlug(slug);
  if (!hearing) return {};
  return buildPageMetadata({
    title: hearing.title,
    description: hearing.description,
    path: `/hearings/${hearing.slug}`,
    keywords: hearing.keywords,
  });
}

export default async function HearingPage({ params }: Props) {
  const { slug } = await params;
  const hearing = getHearingBySlug(slug);
  if (!hearing) notFound();

  const related = HEARING_SEO_PAGES.filter((h) => h.slug !== hearing.slug).slice(
    0,
    6
  );
  const openRequests = await getPublicOpenRequests({
    hearingTypeIncludes: hearing.name,
    limit: 8,
  });
  const pagePath = `/hearings/${hearing.slug}`;
  const courthouseGuides = (hearing.courthouseGuides ?? []).flatMap((g) => {
    const court = getDirectoryCourthouse(g.countySlug, g.courthouseSlug);
    return court
      ? [
          {
            href: `/courtroom-directory/${g.countySlug}/${g.courthouseSlug}`,
            label: court.name,
            description: g.note,
          },
        ]
      : [];
  });

  return (
    <MarketingShell>
      <JsonLd
        data={serviceJsonLd({
          name: `${hearing.name} appearance attorney coverage`,
          description: hearing.description,
          path: pagePath,
          serviceType: `${hearing.name} court appearance coverage`,
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Hearing types", path: "/hearings" },
          { name: hearing.name, path: pagePath },
        ])}
      />
      {hearing.faqs?.length ? (
        <JsonLd data={faqPageJsonLd(hearing.faqs, absoluteUrl(pagePath))} />
      ) : null}
      <SeoHero
        eyebrow="Hearing coverage"
        title={`${hearing.name} appearance attorney`}
        description={hearing.intro}
        secondaryCta={{
          href: "/court-appearance-coverage",
          label: "All court coverage",
        }}
      />

      <SeoSignupStrip
        role="firm"
        title={`Cover a ${hearing.name.toLowerCase()}`}
        description="Post with instructions and attachments. Only pay if matched."
        requests={openRequests}
        requestsTitle={`Open ${hearing.name.toLowerCase()} requests`}
      />

      <SeoSection title="What to expect">
        <BulletList items={hearing.whatToExpect} />
      </SeoSection>

      {hearing.guide?.map((section, i) => (
        <SeoSection
          key={section.heading}
          title={section.heading}
          className={i % 2 === 0 ? "border-t border-navy-100" : "bg-navy-50/60"}
        >
          <div className="max-w-3xl space-y-4 text-navy-600">
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </SeoSection>
      ))}

      <SeoSection title="Lead time & pricing" className="border-t border-navy-100">
        <div className="grid gap-8 md:grid-cols-2">
          <div>
            <h3 className="font-semibold text-navy-900">Lead time</h3>
            <p className="mt-2 text-navy-600">{hearing.leadTime}</p>
          </div>
          <div>
            <h3 className="font-semibold text-navy-900">Pricing</h3>
            <p className="mt-2 text-navy-600">{hearing.pricingNote}</p>
            <p className="mt-3 text-sm text-navy-500">
              <Link
                href="/appearance-attorney-pricing"
                className="font-medium text-navy-800 underline-offset-2 hover:underline"
              >
                Full pricing overview
              </Link>
            </p>
          </div>
        </div>
      </SeoSection>

      <SeoSection title="Tips for a faster match" className="bg-navy-50/60">
        <BulletList items={hearing.tips} />
      </SeoSection>

      {hearing.slug === "workers-compensation" ? (
        <SeoSection title="Nevada workers’ compensation hearing offices">
          <p className="mb-6 max-w-3xl text-navy-600">
            Name the Hearings Division office (Las Vegas or Carson City) and
            whether the matter is before a Hearing Officer or an Appeals Officer.
          </p>
          <LinkGrid
            links={WC_VENUES.map((venue) => ({
              href: `/workers-compensation-hearing-representative/${venue.slug}`,
              label: venue.name,
              description: venue.address,
            }))}
          />
          <p className="mt-4 text-sm text-navy-500">
            <Link
              href="/workers-compensation-hearing-representative"
              className="font-medium text-navy-800 underline-offset-2 hover:underline"
            >
              Why workers’ comp attorneys join
            </Link>
          </p>
        </SeoSection>
      ) : (
        <SeoSection title="Covered in major counties">
          <LinkGrid
            links={COUNTY_SEO_PAGES.slice(0, 9).map((c) => ({
              href: `/counties/${c.slug}`,
              label: c.name,
            }))}
          />
        </SeoSection>
      )}

      {courthouseGuides.length > 0 ? (
        <SeoSection
          title={`Courthouses that hear ${hearing.name.toLowerCase()} matters`}
          className="border-t border-navy-100"
        >
          <LinkGrid links={courthouseGuides} />
        </SeoSection>
      ) : null}

      {hearing.faqs?.length ? (
        <SeoSection
          title={`${hearing.name} appearance FAQ`}
          className="border-t border-navy-100"
        >
          <FaqList faqs={hearing.faqs} />
        </SeoSection>
      ) : null}

      <SeoSection title="Related hearing types">
        <LinkGrid
          links={related.map((h) => ({
            href: `/hearings/${h.slug}`,
            label: h.name,
          }))}
        />
      </SeoSection>

      <SeoCtaBand
        title={`Hire counsel for a ${hearing.name.toLowerCase()}`}
        description="Post your request with instructions and attachments. Only pay if matched."
        secondaryHref="/last-minute-appearance-attorney"
        secondaryLabel="Need same-day?"
      />
    </MarketingShell>
  );
}
