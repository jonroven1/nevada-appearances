import type { Metadata } from "next";
import Link from "next/link";
import { Scale, Shield, Zap } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { LinkGrid, SeoCtaBand } from "@/components/marketing/SeoPrimitives";
import { APP_GUARANTEE, APP_NAME, APP_TAGLINE } from "@/lib/constants";
import { COUNTY_SEO_PAGES } from "@/lib/seo/counties";
import { buildPageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Nevada Appearance Attorneys | Court & Deposition Coverage",
  description:
    "Nevada Appearances — hire appearance attorneys for court hearings and depositions statewide. Court appearance coverage, same-day options, only pay if matched.",
  path: "/",
  keywords: [
    "Nevada appearance attorney",
    "appearance attorney Nevada",
    "court appearance attorney Nevada",
    "Nevada court appearance coverage",
    "appearance counsel Nevada",
    "special appearance attorney Nevada",
    "attorney appearance services",
    "court coverage for attorneys",
    "local appearance counsel",
    "per diem attorney Nevada",
    "freelance appearance attorney",
    "Nevada attorney coverage service",
  ],
});

export default function HomePage() {
  return (
    <>
      <Header />
      <main>
        <section className="bg-gradient-to-b from-navy-50 to-white">
          <div className="mx-auto max-w-6xl px-4 py-20 text-center">
            <p className="mb-3 text-sm font-medium uppercase tracking-wide text-gold-600">
              {APP_TAGLINE}
            </p>
            <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight text-navy-900 sm:text-5xl">
              Nevada Appearance Attorneys
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-navy-600">
              Court appearance coverage and deposition counsel across Nevada.
              Submit once — we notify attorneys who cover that county.
            </p>
            <p className="mt-3 text-xl font-semibold text-gold-600">
              {APP_GUARANTEE}
            </p>
            <p className="mt-2 text-sm text-navy-500">
              No match by the deadline? No charge. We are not a lawyer referral
              service.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link href="/signup?role=firm">
                <Button size="lg">I need an appearance attorney</Button>
              </Link>
              <Link href="/signup?role=attorney">
                <Button variant="outline" size="lg">
                  Join as an appearance attorney
                </Button>
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-navy-600">
              <Link
                href="/courtroom-directory"
                className="underline-offset-2 hover:underline"
              >
                Courtroom directory
              </Link>
              <Link
                href="/court-appearance-coverage"
                className="underline-offset-2 hover:underline"
              >
                Court coverage
              </Link>
              <Link
                href="/deposition-coverage"
                className="underline-offset-2 hover:underline"
              >
                Depositions
              </Link>
              <Link
                href="/last-minute-appearance-attorney"
                className="underline-offset-2 hover:underline"
              >
                Same-day
              </Link>
              <Link
                href="/appearance-attorney-pricing"
                className="underline-offset-2 hover:underline"
              >
                Pricing
              </Link>
              <Link
                href="/appearance-attorney-jobs"
                className="underline-offset-2 hover:underline"
              >
                Attorney jobs
              </Link>
              <Link
                href="/per-diem-attorney-nevada"
                className="underline-offset-2 hover:underline"
              >
                Per diem attorneys
              </Link>
              <Link
                href="/workers-compensation-hearing-representative"
                className="underline-offset-2 hover:underline"
              >
                Workers&apos; comp hearings
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16">
          <div className="grid gap-8 md:grid-cols-3">
            <div className="rounded-xl border border-navy-100 bg-white p-6">
              <Zap className="h-8 w-8 text-gold-500" />
              <h3 className="mt-4 text-lg font-semibold text-navy-900">Instant broadcast</h3>
              <p className="mt-2 text-navy-600">
                Your request is sent to attorneys who cover that county and
                practice area — not posted to a public board.
              </p>
            </div>
            <div className="rounded-xl border border-navy-100 bg-white p-6">
              <Shield className="h-8 w-8 text-gold-500" />
              <h3 className="mt-4 text-lg font-semibold text-navy-900">Only pay if matched</h3>
              <p className="mt-2 text-navy-600">
                Your card is saved securely, but you&apos;re charged only when an
                attorney accepts. No match? You pay nothing.
              </p>
            </div>
            <div className="rounded-xl border border-navy-100 bg-white p-6">
              <Scale className="h-8 w-8 text-gold-500" />
              <h3 className="mt-4 text-lg font-semibold text-navy-900">Nevada-focused</h3>
              <p className="mt-2 text-navy-600">
                Built for Nevada court calendars and depositions, with
                transparent flat pricing. Hiring firms choose whom to engage;
                we do not recommend or vouch for counsel.
              </p>
            </div>
          </div>
        </section>

        <section className="border-t border-navy-100 bg-white py-16">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-2xl font-bold text-navy-900">
              Coverage where Nevada firms need it
            </h2>
            <p className="mt-2 max-w-2xl text-navy-600">
              Win the long tail — county, courthouse, and proceeding type — not
              just one statewide keyword.
            </p>
            <div className="mt-8">
              <LinkGrid
                links={COUNTY_SEO_PAGES.slice(0, 9).map((c) => ({
                  href: `/counties/${c.slug}`,
                  label: `${c.name} appearance attorneys`,
                }))}
              />
            </div>
            <p className="mt-4 text-sm text-navy-500">
              <Link
                href="/courtroom-directory"
                className="font-medium text-navy-800 underline-offset-2 hover:underline"
              >
                Courtroom directory
              </Link>
              {" · "}
              <Link
                href="/counties"
                className="font-medium text-navy-800 underline-offset-2 hover:underline"
              >
                All county pages
              </Link>
              {" · "}
              <Link
                href="/hearings"
                className="font-medium text-navy-800 underline-offset-2 hover:underline"
              >
                Coverage by hearing type
              </Link>
            </p>
          </div>
        </section>

        <section className="border-t border-navy-100 bg-navy-50/60 py-16">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-2xl font-bold text-navy-900">
              Appearance work for Nevada attorneys
            </h2>
            <p className="mt-2 max-w-2xl text-navy-600">
              Cover hearings in Las Vegas, Reno, Carson City, and the rural
              district courts. Join free and keep 100% of the posted fee.
            </p>
            <div className="mt-8">
              <LinkGrid
                links={[
                  {
                    href: "/appearance-attorney-jobs/clark-county",
                    label: "Las Vegas appearance attorney jobs",
                    description: "Regional Justice Center · Family Court",
                  },
                  {
                    href: "/appearance-attorney-jobs/washoe-county",
                    label: "Reno appearance attorney jobs",
                    description: "Second Judicial District · Reno and Sparks justice courts",
                  },
                  {
                    href: "/appearance-attorney-jobs/carson-city",
                    label: "Carson City appearance attorney jobs",
                    description: "First, Third, and Ninth Judicial Districts",
                  },
                  {
                    href: "/workers-compensation-hearing-representative",
                    label: "Workers' comp hearing jobs",
                    description: "Hearing and Appeals Officers · Las Vegas & Carson City",
                  },
                ]}
              />
            </div>
          </div>
        </section>

        <section className="bg-navy-900 py-16 text-white">
          <div className="mx-auto max-w-3xl px-4 text-center">
            <h2 className="text-3xl font-bold">How it works</h2>
            <ol className="mt-8 space-y-4 text-left text-navy-100">
              <li className="rounded-lg bg-navy-800 p-4">
                <span className="font-semibold text-gold-400">1.</span> Law firm
                submits an appearance request in under 60 seconds.
              </li>
              <li className="rounded-lg bg-navy-800 p-4">
                <span className="font-semibold text-gold-400">2.</span> Platform
                notifies Nevada appearance attorneys who cover that county.
              </li>
              <li className="rounded-lg bg-navy-800 p-4">
                <span className="font-semibold text-gold-400">3.</span> First
                attorney to accept gets the job — you&apos;re charged only then.
              </li>
              <li className="rounded-lg bg-navy-800 p-4">
                <span className="font-semibold text-gold-400">4.</span> No match
                by the deadline? Request expires. You pay nothing.
              </li>
            </ol>
            <Link href="/signup?role=firm" className="mt-8 inline-block">
              <Button variant="secondary" size="lg">
                Get started with {APP_NAME}
              </Button>
            </Link>
          </div>
        </section>

        <SeoCtaBand
          title="Appearance attorney jobs"
          description="Keep 100% of the posted fee — firms pay the booking fee. Join free for Nevada court and deposition assignments."
          primaryHref="/appearance-attorney-jobs"
          primaryLabel="View open jobs"
          secondaryHref="/signup?role=attorney"
          secondaryLabel="Sign up as counsel"
        />
      </main>
      <Footer />
    </>
  );
}
