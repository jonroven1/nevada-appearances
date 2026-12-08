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
import { FREELANCE_ATTORNEY_FAQS } from "@/lib/seo/attorneyFaqs";
import {
  breadcrumbJsonLd,
  faqPageJsonLd,
} from "@/lib/seo/jsonld";
import { JOB_MARKETS, JOBS_GUARANTEE, JOBS_PITCH } from "@/lib/seo/jobs";
import { absoluteUrl, buildPageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Freelance Attorney Nevada | Flexible Court Appearance Work",
  description:
    "Freelance attorney work in Nevada: paid court appearances and deposition coverage on your schedule. Join free, see the rate first, and choose only the assignments you want.",
  path: "/freelance-attorney-nevada",
  keywords: [
    "freelance attorney Nevada",
    "freelance attorney jobs Nevada",
    "freelance litigation attorney",
    "contract attorney Nevada",
    "attorney side work Nevada",
    "gig attorney Nevada",
  ],
});

export default function FreelanceAttorneyNevadaPage() {
  const faqs = [...FREELANCE_ATTORNEY_FAQS];
  const pageUrl = absoluteUrl("/freelance-attorney-nevada");

  return (
    <MarketingShell>
      <JsonLd data={faqPageJsonLd(faqs, pageUrl)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          {
            name: "Freelance attorney Nevada",
            path: "/freelance-attorney-nevada",
          },
        ])}
      />

      <SeoHero
        eyebrow="Freelance attorney Nevada"
        title="Freelance Attorney Work: Nevada Court & Deposition Coverage"
        description="Build flexible income as a Nevada-licensed freelance attorney. Keep 100% of the posted fee — firms pay the booking fee."
        showGuarantee
        guaranteeText={JOBS_GUARANTEE}
        primaryCta={{ href: "/signup?role=attorney", label: "Join free" }}
        secondaryCta={{
          href: "/appearance-attorney-jobs#open-jobs",
          label: "See open jobs",
        }}
      />

      <SeoSection title="Freelance appearance work that fits your day">
        <p className="max-w-3xl text-navy-600">
          Many Nevada attorneys want courtroom work without a full caseload.
          Nevada Appearances is built for freelance, contract, and side-work
          counsel who want matching assignments in the counties they already
          cover.
        </p>
        <div className="mt-6">
          <BulletList
            items={[
              "Keep 100% of the posted fee — firms pay the booking fee",
              "Filter by county, remote vs. in-person, and practice area",
              "Accept status checks, motions, emergency hearings, eviction calendars, and depositions",
              "See the offered fee before you commit",
              "Get paid through Stripe with tax info collected for 1099s",
            ]}
          />
        </div>
      </SeoSection>

      <SeoSection title="Remote and contract appearance attorney work" className="border-t border-navy-100">
        <div className="max-w-3xl space-y-4 text-navy-600">
          <p>
            Remote legal work for Nevada attorneys is usually a deposition
            or a court appearance the court allows by video, not a full-time
            remote associate job. Contract appearance attorneys take those
            assignments one at a time: the posting says whether it is remote or
            in person, names the county, and shows the rate before you accept.
          </p>
          <p>
            Temporary attorney work here means a single hearing or a short run
            of coverage, not a staff position. On-demand coverage is the same
            marketplace when the hearing is today or tomorrow. Firms post the
            request. You take it only if the time, court, and fee work.
          </p>
        </div>
      </SeoSection>

      <SeoSection title="Where freelance attorneys find the most demand" className="bg-navy-50/60">
        <LinkGrid
          links={JOB_MARKETS.map((m) => ({
            href: `/appearance-attorney-jobs/${m.slug}`,
            label: `${m.label} freelance appearance jobs`,
          }))}
        />
      </SeoSection>

      <SeoSection title="Related paths">
        <p className="max-w-3xl text-navy-600">
          Looking for day-rate language? See{" "}
          <Link
            href="/per-diem-attorney-nevada"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            per diem attorney Nevada
          </Link>
          . Ready to browse markets? Start at{" "}
          <Link
            href="/appearance-attorney-jobs"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            appearance attorney jobs
          </Link>
          .
        </p>
      </SeoSection>

      <SeoSection title="Freelance attorney FAQ" className="border-t border-navy-100">
        <FaqList faqs={faqs} />
      </SeoSection>

      <SeoCtaBand
        title="Create your free freelance attorney profile"
        description={JOBS_PITCH}
        primaryHref="/signup?role=attorney"
        primaryLabel="Join as appearance attorney"
      />
    </MarketingShell>
  );
}
