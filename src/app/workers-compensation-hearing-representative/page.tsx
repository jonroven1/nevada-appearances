import type { Metadata } from "next";
import Link from "next/link";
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
import { APP_NAME } from "@/lib/constants";
import {
  breadcrumbJsonLd,
  faqPageJsonLd,
  jobPostingCollectionJsonLd,
} from "@/lib/seo/jsonld";
import { absoluteUrl, buildPageMetadata } from "@/lib/seo/site";
import {
  HEARING_REP_FAQS,
  HEARING_REP_PITCH,
  WC_ASSIGNMENT_TYPES,
  WC_VENUES,
  WHY_HEARING_REPS_JOIN,
} from "@/lib/seo/wc-hearings";

export const metadata: Metadata = buildPageMetadata({
  title: "Nevada Workers' Comp Hearing Attorney Jobs | Hearing & Appeals Officers",
  description:
    "Cover Nevada workers' compensation hearings before Hearing Officers and Appeals Officers in Las Vegas and Carson City. Join free, see the rate, no minimum commitment.",
  path: "/workers-compensation-hearing-representative",
  keywords: [
    "Nevada workers compensation hearing attorney",
    "Nevada appeals officer hearing",
    "Nevada hearing officer workers comp",
    "workers compensation appearance attorney Nevada",
    "Nevada Hearings Division",
    "Las Vegas workers comp hearing coverage",
  ],
});

export default function HearingRepresentativePage() {
  const faqs = [...HEARING_REP_FAQS];
  const pageUrl = absoluteUrl("/workers-compensation-hearing-representative");

  return (
    <MarketingShell>
      <JsonLd
        data={jobPostingCollectionJsonLd({
          name: "Nevada Workers' Compensation Hearing Attorney Jobs",
          description:
            "Paid appearance assignments for Nevada-licensed attorneys who cover workers' compensation hearings before the Nevada Hearings Division.",
          path: "/workers-compensation-hearing-representative",
          occupationName: "Workers' Compensation Appearance Attorney",
          occupationDescription:
            "Nevada-licensed attorney covering workers' compensation hearings before Hearing Officers and Appeals Officers of the Nevada Department of Administration, Hearings Division.",
        })}
      />
      <JsonLd data={faqPageJsonLd(faqs, pageUrl)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          {
            name: "Workers' comp hearing jobs",
            path: "/workers-compensation-hearing-representative",
          },
        ])}
      />

      <SeoHero
        eyebrow="For Nevada workers' compensation attorneys"
        title={`Why workers' comp attorneys join ${APP_NAME}`}
        description={HEARING_REP_PITCH}
        showGuarantee={false}
        primaryCta={{ href: "/signup?role=attorney", label: "Join free" }}
        secondaryCta={{ href: "#wc-venues", label: "See hearing offices" }}
      />

      <SeoSection title="Workers' compensation work on your terms">
        <p className="max-w-3xl text-navy-600">
          Nevada has no workers&apos; compensation appeals board. A disputed
          claim decision goes to a Hearing Officer, then on appeal to an
          Appeals Officer — both in the Nevada Department of Administration,
          Hearings Division — and from there to district court on judicial
          review. Firms need counsel who know the difference between a Hearing
          Officer calendar and an Appeals Officer settlement conference.{" "}
          {APP_NAME} matches those assignments to attorneys who list
          workers&apos; compensation and the counties they cover.
        </p>
        <div className="mt-6 grid gap-8 md:grid-cols-2">
          <div>
            <h3 className="font-semibold text-navy-900">Why attorneys join</h3>
            <div className="mt-3">
              <BulletList items={[...WHY_HEARING_REPS_JOIN]} />
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-navy-900">Assignment types</h3>
            <div className="mt-3">
              <BulletList items={[...WC_ASSIGNMENT_TYPES]} />
            </div>
          </div>
        </div>
      </SeoSection>

      <SeoSection title="How it works" className="border-t border-navy-100">
        <ol className="max-w-3xl space-y-4 text-navy-700">
          <li>
            <span className="font-semibold text-navy-900">1. Create a free profile</span>{" "}
            — State Bar of Nevada number, the counties you cover, workers&apos;
            compensation as a practice area, and payout setup.
          </li>
          <li>
            <span className="font-semibold text-navy-900">2. Browse matching work</span>{" "}
            — open workers&apos; compensation appearance requests show on your
            dashboard for the counties you selected.
          </li>
          <li>
            <span className="font-semibold text-navy-900">3. Accept what you want</span>{" "}
            — see the offered rate, confirm the office and officer, and skip
            anything that does not fit.
          </li>
          <li>
            <span className="font-semibold text-navy-900">4. Appear and get paid</span>{" "}
            — cover the hearing, submit your appearance report to release your
            fee, and track payouts in Earnings.
          </li>
        </ol>
      </SeoSection>

      <SeoSection
        title="Nevada workers' compensation hearing offices"
        className="bg-navy-50/60"
      >
        <div id="wc-venues" className="scroll-mt-24">
          <p className="max-w-3xl text-navy-600">
            The Hearings Division has two locations. Addresses are from
            hearings.nv.gov and can change; confirm the location on your notice
            of hearing.
          </p>
          <div className="mt-6">
            <LinkGrid
              links={WC_VENUES.map((venue) => ({
                href: `/workers-compensation-hearing-representative/${venue.slug}`,
                label: venue.name,
                description: `${venue.region} · ${venue.address}`,
              }))}
            />
          </div>
          <p className="mt-6 text-sm text-navy-500">
            Hiring coverage instead? See{" "}
            <Link
              href="/hearings/workers-compensation"
              className="font-medium text-navy-800 underline-offset-2 hover:underline"
            >
              workers&apos; compensation appearance coverage
            </Link>
            .
          </p>
        </div>
      </SeoSection>

      <SeoSection title="Who this is for">
        <BulletList
          items={[
            "Nevada-licensed attorneys who handle workers' compensation hearings",
            "Claimant and defense counsel filling open mornings at the Hearings Division",
            "Las Vegas attorneys who can cover Rancho Drive calendars on short notice",
            "Reno and Carson City attorneys who can cover Northern Nevada hearings in Carson City",
          ]}
        />
      </SeoSection>

      <SeoSection title="Workers' comp hearing FAQ" className="border-t border-navy-100">
        <FaqList faqs={faqs} />
      </SeoSection>

      <SeoCtaBand
        title="Join free and cover the Hearings Division office you know"
        description={HEARING_REP_PITCH}
        primaryHref="/signup?role=attorney"
        primaryLabel="Create attorney account"
        secondaryHref="/appearance-attorney-jobs"
        secondaryLabel="All appearance attorney jobs"
      />
    </MarketingShell>
  );
}
