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
import { JsonLd } from "@/components/seo/JsonLd";
import { PER_DIEM_FAQS } from "@/lib/seo/attorneyFaqs";
import {
  breadcrumbJsonLd,
  faqPageJsonLd,
} from "@/lib/seo/jsonld";
import { JOB_MARKETS, JOBS_GUARANTEE, JOBS_PITCH } from "@/lib/seo/jobs";
import { absoluteUrl, buildPageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Per Diem Attorney Jobs Nevada — Keep 100% of the Fee",
  description:
    "Per diem attorney jobs in Nevada paying ~$125–275+ per hearing. Keep 100% of the posted fee, see the rate before you accept, and pick only the hearings you want. Join free.",
  path: "/per-diem-attorney-nevada",
  keywords: [
    "per diem attorney Nevada",
    "per diem attorney jobs Nevada",
    "Nevada per diem counsel",
    "per diem court appearance attorney",
    "appearance attorney per diem",
    "contract appearance attorney Nevada",
  ],
});

export default function PerDiemAttorneyNevadaPage() {
  const faqs = [...PER_DIEM_FAQS];
  const pageUrl = absoluteUrl("/per-diem-attorney-nevada");

  return (
    <MarketingShell>
      <JsonLd data={faqPageJsonLd(faqs, pageUrl)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          {
            name: "Per diem attorney Nevada",
            path: "/per-diem-attorney-nevada",
          },
        ])}
      />

      <SeoHero
        eyebrow="Per diem attorney Nevada"
        title="Per Diem Attorney Jobs in Nevada — Keep 100% of the Fee"
        description="Turn open calendar time into paid court and deposition coverage — routine hearings often pay ~$125–200 and law & motion ~$175–275+. You keep 100% of the posted fee; firms pay the booking fee."
        showGuarantee
        guaranteeText={JOBS_GUARANTEE}
        primaryCta={{ href: "/signup?role=attorney", label: "Join free" }}
        secondaryCta={{
          href: "/appearance-attorney-jobs#open-jobs",
          label: "See open jobs",
        }}
      />

      <SeoSection title="How per diem and appearance attorney work works in Nevada">
        <div className="max-w-3xl space-y-4 text-navy-600">
          <p>
            A per diem lawyer covers one hearing or deposition for another
            attorney, usually for a flat fee. In Nevada that work is also
            called appearance counsel, contract coverage, or freelance court
            appearances. The hiring lawyer keeps the client. You appear, report
            back, and get paid for that assignment.
          </p>
          <p>
            Nevada Appearances is the marketplace for that work. Firms post
            the courthouse, hearing type, and offered rate. Licensed attorneys
            who cover that county accept the ones that fit. There is no
            subscription and no minimum number of appearances.
          </p>
          <p>
            Remote and in-person assignments are both posted. Remote coverage
            is common for depositions and some court appearances. In-person
            work still depends on being able to reach the courthouse that
            morning. Attorneys who want contract or remote appearance work can
            also read{" "}
            <Link
              href="/freelance-attorney-nevada"
              className="font-medium text-navy-800 underline-offset-2 hover:underline"
            >
              freelance attorney Nevada
            </Link>
            .
          </p>
        </div>
      </SeoSection>

      <SeoSection title="What per diem attorneys do" className="border-t border-navy-100">
        <p className="max-w-3xl text-navy-600">
          Per diem attorneys — also called appearance attorneys — cover a
          specific hearing or deposition for another lawyer or firm. Nevada
          Appearances connects licensed counsel with matching requests by
          county, court, and practice area so you can build flexible income
          without a traditional job board.
        </p>
        <div className="mt-6">
          <BulletList
            items={[
              "Flat-fee court appearances and hourly deposition coverage",
              "In-person and remote assignments",
              "No subscription and no minimum commitment",
              "Rate shown before you accept",
            ]}
          />
        </div>
      </SeoSection>

      <SeoSection title="High-demand markets" className="bg-navy-50/60">
        <LinkGrid
          links={JOB_MARKETS.map((m) => ({
            href: `/appearance-attorney-jobs/${m.slug}`,
            label: `${m.label} per diem / appearance jobs`,
          }))}
        />
        <p className="mt-4 text-sm text-navy-500">
          See all markets on{" "}
          <Link
            href="/appearance-attorney-jobs"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            appearance attorney jobs
          </Link>
          .
        </p>
      </SeoSection>

      <SeoSection title="Per diem attorney FAQ" className="border-t border-navy-100">
        <FaqList faqs={faqs} />
      </SeoSection>

      <HireCallout />

      <SeoCtaBand
        title="Start taking Nevada per diem work"
        description={JOBS_PITCH}
        primaryHref="/signup?role=attorney"
        primaryLabel="Create attorney account"
        secondaryHref="/freelance-attorney-nevada"
        secondaryLabel="Freelance attorney Nevada"
      />
    </MarketingShell>
  );
}
