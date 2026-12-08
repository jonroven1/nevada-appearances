import type { Metadata } from "next";
import Link from "next/link";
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
import { COURTHOUSE_SEO_PAGES } from "@/lib/seo/courthouses";
import {
  breadcrumbJsonLd,
  faqPageJsonLd,
  jobPostingCollectionJsonLd,
} from "@/lib/seo/jsonld";
import { absoluteUrl, buildPageMetadata } from "@/lib/seo/site";
import {
  ASSIGNMENT_TYPES,
  JOB_MARKETS,
  JOBS_GUARANTEE,
  JOBS_PITCH,
} from "@/lib/seo/jobs";
import { getPublicOpenRequests } from "@/lib/seo/public-open-requests";

/** Refresh the live open-jobs board about every 5 minutes. */
export const revalidate = 300;

export const metadata: Metadata = buildPageMetadata({
  title: "Appearance Attorney Jobs Nevada — Keep 100% of the Fee",
  description:
    "Appearance attorney jobs in Nevada paying ~$125–275+ per hearing — and you keep 100% of the posted fee. See live open hearings by courthouse, pick your counties, join free.",
  path: "/appearance-attorney-jobs",
  keywords: [
    "appearance attorney jobs",
    "appearance attorney jobs Nevada",
    "appearance attorney assignments",
    "court appearance attorney jobs",
    "per diem attorney jobs Nevada",
    "freelance attorney work Nevada",
    "contract attorney court appearances",
    "deposition coverage assignments",
    "local counsel assignments",
    "part-time attorney gigs Nevada",
    "remote appearance attorney jobs",
    "attorney side work Nevada",
    "paid court appearances",
    "appearance counsel jobs",
    "overflow attorney work",
  ],
});

export default async function AppearanceAttorneyJobsPage() {
  const faqs = [...ATTORNEY_JOBS_FAQS];
  const pageUrl = absoluteUrl("/appearance-attorney-jobs");
  const openRequests = await getPublicOpenRequests();

  return (
    <MarketingShell>
      <JsonLd
        data={jobPostingCollectionJsonLd({
          name: "Appearance Attorney Jobs in Nevada",
          description:
            "Paid court appearance and deposition assignments for Nevada-licensed attorneys. Keep 100% of the posted fee.",
          path: "/appearance-attorney-jobs",
        })}
      />
      <JsonLd data={faqPageJsonLd(faqs, pageUrl)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Appearance attorney jobs", path: "/appearance-attorney-jobs" },
        ])}
      />

      <SeoHero
        eyebrow="For appearance attorneys"
        title="Appearance Attorney Jobs in Nevada — Keep 100% of the Fee"
        description="Get paid ~$125–275+ to cover hearings in the courts you're already in. Firms post the hearing and the fee; you accept only what fits and keep every dollar of it — firms pay the booking fee. No subscription, no minimums."
        showGuarantee
        guaranteeText={JOBS_GUARANTEE}
        primaryCta={{
          href: "/signup?role=attorney",
          label: "Join free",
        }}
        secondaryCta={{
          href: "#open-jobs",
          label: "See open jobs",
        }}
      />

      <SeoSection title="Open appearance jobs right now">
        <div id="open-jobs" className="scroll-mt-24">
          <p className="max-w-3xl text-navy-600">
            Live open requests by courthouse and fee. Case and firm names stay
            private until you join. First approved attorney to accept gets the
            job.
          </p>
          <div className="mt-6">
            <OpenRequestsBoard requests={openRequests} />
          </div>
        </div>
      </SeoSection>

      <SeoSection title="Where to start in Nevada" className="border-t border-navy-100 bg-gold-500/5">
        <p className="max-w-3xl text-navy-600">
          Most Nevada court work is in Las Vegas and Reno, with Carson City and
          the rural district courts close behind. Northern Nevada workers&apos;
          comp hearings are in Carson City.
        </p>
        <div className="mt-6">
          <LinkGrid
            links={[
              {
                href: "/appearance-attorney-jobs/clark-county",
                label: "Las Vegas & Clark County appearance attorney jobs",
                description: "Regional Justice Center · Family Court · Henderson · North Las Vegas",
              },
              {
                href: "/appearance-attorney-jobs/washoe-county",
                label: "Reno & Washoe County appearance attorney jobs",
                description: "Second Judicial District · Reno and Sparks justice courts",
              },
              {
                href: "/appearance-attorney-jobs/carson-city",
                label: "Carson City & Carson Valley appearance attorney jobs",
                description: "First, Third, and Ninth Judicial Districts",
              },
            ]}
          />
        </div>
      </SeoSection>

      <SeoSection title="Paid court and deposition work — on your terms">
        <p className="max-w-3xl text-navy-600">
          Nevada Appearances sends you appearance assignments filtered to
          your counties and practice areas. Firms post the hearing and the fee;
          you accept only what fits. Built for attorneys who want appearance,
          freelance, or overflow work without an agency taking a cut of your
          fee.
        </p>
        <div className="mt-6 grid gap-8 md:grid-cols-2">
          <div>
            <h3 className="font-semibold text-navy-900">Why attorneys join</h3>
            <div className="mt-3">
              <BulletList
                items={[
                  "Keep 100% of the posted fee — firms pay the booking fee",
                  "Join free — no subscription, no minimum commitment",
                  "See the offered rate before you commit",
                  "Paid via Stripe after you appear and submit your report",
                  "Nevada-only; State Bar–verified network",
                  "Great for solos, small firms, new admittees, and side work",
                ]}
              />
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-navy-900">Assignment types</h3>
            <div className="mt-3">
              <BulletList items={[...ASSIGNMENT_TYPES]} />
            </div>
          </div>
        </div>
      </SeoSection>

      <SeoSection title="What Nevada appearance attorneys typically earn">
        <p className="max-w-3xl text-navy-600">
          Offers vary by county, hearing type, and lead time. Use these as
          planning ranges — each request shows the exact attorney budget before
          you accept.
        </p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: "Routine court appearance",
              detail: "Status check, calendar call",
              range: "Often ~$125–200+ flat",
            },
            {
              title: "Law & motion",
              detail: "Argued calendars and contested hearings",
              range: "Often ~$175–275+ flat",
            },
            {
              title: "Deposition coverage",
              detail: "In-person or remote, hourly",
              range: "Hourly tiers set by the hiring firm",
            },
          ].map((item) => (
            <li
              key={item.title}
              className="rounded-lg border border-navy-100 bg-white p-4"
            >
              <p className="font-semibold text-navy-900">{item.title}</p>
              <p className="mt-1 text-sm text-navy-600">{item.detail}</p>
              <p className="mt-2 text-sm font-medium text-gold-600">{item.range}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-navy-500">
          Full breakdown:{" "}
          <Link
            href="/how-much-do-appearance-attorneys-make"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            how much do appearance attorneys make in Nevada
          </Link>
          . Hiring-side overview:{" "}
          <Link
            href="/appearance-attorney-pricing"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            appearance attorney pricing
          </Link>
          .
        </p>
      </SeoSection>

      <SeoSection title="How it works" className="border-t border-navy-100">
        <ol className="max-w-3xl space-y-4 text-navy-700">
          <li>
            <span className="font-semibold text-navy-900">1. Create your free profile</span>{" "}
            — name, phone, State Bar of Nevada number, and counties (under 3 minutes).
          </li>
          <li>
            <span className="font-semibold text-navy-900">2. Browse matching work</span>{" "}
            — open assignments appear on your attorney dashboard for the counties
            you cover, and we email you when a new one is posted.
          </li>
          <li>
            <span className="font-semibold text-navy-900">3. Accept what you want</span>{" "}
            — see your payout up front (100% of the posted fee). Connect Stripe
            only when you accept your first job.
          </li>
          <li>
            <span className="font-semibold text-navy-900">4. Appear and get paid</span>{" "}
            — submit your appearance report and your fee releases; track payouts in Earnings.
          </li>
        </ol>
      </SeoSection>

      <SeoSection title="Appearance attorney jobs by market" className="bg-navy-50/60">
        <div id="markets" className="scroll-mt-24">
          <p className="max-w-3xl text-navy-600">
            Appearance attorney jobs in Las Vegas, Reno, Carson City, Pahrump,
            and Elko. Pick your area:
          </p>
          <div className="mt-6">
            <LinkGrid
              links={JOB_MARKETS.map((m) => ({
                href: `/appearance-attorney-jobs/${m.slug}`,
                label: `${m.label} appearance attorney jobs`,
              }))}
            />
          </div>
        </div>
      </SeoSection>

      <SeoSection title="Major courthouse appearance jobs">
        <p className="max-w-3xl text-navy-600">
          Already appear at one of these courthouses? Get alerts for paid work in
          the buildings you know.
        </p>
        <div className="mt-6">
          <LinkGrid
            links={COURTHOUSE_SEO_PAGES.map((c) => ({
              href: `/courthouse/${c.slug}`,
              label: `${c.shortName} appearance jobs`,
              description: c.county,
            }))}
          />
        </div>
      </SeoSection>

      <SeoSection title="Who this is for">
        <BulletList
          items={[
            "Solo and small-firm litigators filling calendar gaps",
            "Attorneys building an appearance practice",
            "Newly admitted lawyers seeking courtroom reps and flexible income",
            "Counsel near high-volume courthouses seeking steady assignments",
            "Experienced litigators available for depositions and law & motion",
            "Workers’ compensation attorneys covering Hearing and Appeals Officer calendars",
          ]}
        />
        <p className="mt-6 max-w-3xl text-sm text-navy-500">
          Workers’ compensation attorneys: see{" "}
          <Link
            href="/workers-compensation-hearing-representative"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            workers’ comp hearing jobs in Las Vegas and Carson City
          </Link>
          . Need to hire coverage instead? See{" "}
          <Link
            href="/court-appearance-coverage"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            court appearance coverage
          </Link>
          .
        </p>
      </SeoSection>

      <SeoSection title="Appearance attorney FAQ" className="border-t border-navy-100">
        <FaqList faqs={faqs} />
      </SeoSection>

      <HireCallout />

      <SeoCtaBand
        title="Join free and start choosing assignments"
        description={JOBS_PITCH}
        primaryHref="/signup?role=attorney"
        primaryLabel="Create attorney account"
      />
    </MarketingShell>
  );
}
