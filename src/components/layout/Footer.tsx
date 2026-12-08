import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { APP_NAME, CONTACT_EMAIL } from "@/lib/constants";

const FIRM_LINKS = [
  { href: "/courtroom-directory", label: "Courtroom directory" },
  { href: "/court-appearance-coverage", label: "Court appearance coverage" },
  { href: "/deposition-coverage", label: "Deposition coverage" },
  { href: "/last-minute-appearance-attorney", label: "Same-day / last-minute" },
  { href: "/appearance-attorney-pricing", label: "Pricing" },
  { href: "/counties", label: "Coverage by county" },
  { href: "/hearings", label: "Coverage by hearing type" },
] as const;

const ATTORNEY_LINKS = [
  { href: "/appearance-attorney-jobs", label: "Appearance attorney jobs" },
  {
    href: "/how-much-do-appearance-attorneys-make",
    label: "Appearance attorney rates",
  },
  { href: "/per-diem-attorney-nevada", label: "Per diem attorney Nevada" },
  {
    href: "/freelance-attorney-nevada",
    label: "Freelance attorney Nevada",
  },
  {
    href: "/workers-compensation-hearing-representative",
    label: "Workers' comp hearing jobs",
  },
  { href: "/appearance-attorney-jobs/clark-county", label: "Las Vegas appearance jobs" },
  { href: "/appearance-attorney-jobs/washoe-county", label: "Reno appearance jobs" },
  { href: "/signup?role=attorney", label: "Join the network" },
] as const;

export const FOOTER_COURTHOUSE_LINKS = [
  {
    href: "/courtroom-directory/clark/eighth-judicial-district-court-regional-justice-center",
    label: "Regional Justice Center",
  },
  {
    href: "/courtroom-directory/clark/eighth-judicial-district-court-family-division-family-courts-and-services-center",
    label: "Clark County Family Court",
  },
  { href: "/courtroom-directory/clark/henderson-justice-court", label: "Henderson Justice Court" },
  { href: "/courtroom-directory/washoe/second-judicial-district-court", label: "Second Judicial District Court" },
  { href: "/courtroom-directory/washoe/reno-justice-court", label: "Reno Justice Court" },
  { href: "/courthouse/first-judicial-district-court", label: "Carson City courthouse jobs" },
  { href: "/workers-compensation-hearing-representative", label: "Workers' comp hearing offices" },
] as const;

const LEGAL_LINKS = [
  { href: "/contact", label: "Contact us" },
  { href: "/feedback", label: "Feedback" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/sms", label: "SMS Terms" },
] as const;

export function Footer() {
  return (
    <footer className="mt-auto border-t border-navy-100 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 native:py-5">
        {/* SEO link lists are for the website only; the iOS app keeps the legal row. */}
        <div className="grid gap-8 break-words sm:grid-cols-2 lg:grid-cols-4 native:hidden [&>*]:min-w-0">
          <div>
            <Logo className="h-7 w-auto" />
            <p className="mt-3 text-sm text-navy-500">
              Nevada&apos;s appearance attorney marketplace — court coverage
              and deposition counsel statewide. Not a lawyer referral service.
            </p>
            <p className="mt-3 text-sm text-navy-600">
              <Link
                href="/contact"
                className="hover:text-navy-900 hover:underline hover:underline-offset-2"
              >
                Contact us
              </Link>
              {" · "}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="break-all hover:text-navy-900 hover:underline hover:underline-offset-2"
              >
                {CONTACT_EMAIL}
              </a>
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-navy-900">For hiring firms</p>
            <ul className="mt-3 space-y-2 text-sm text-navy-600">
              {FIRM_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="hover:text-navy-900 hover:underline hover:underline-offset-2"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-navy-900">
              For appearance attorneys
            </p>
            <ul className="mt-3 space-y-2 text-sm text-navy-600">
              {ATTORNEY_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="hover:text-navy-900 hover:underline hover:underline-offset-2"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-navy-900">Courthouse guides</p>
            <ul className="mt-3 space-y-2 text-sm text-navy-600">
              {FOOTER_COURTHOUSE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="hover:text-navy-900 hover:underline hover:underline-offset-2"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-8 min-w-0 border-t border-navy-100 pt-6 text-center text-sm text-navy-500 sm:text-left native:mt-0 native:border-t-0 native:pt-0 native:text-center native:text-xs">
          <div className="flex min-w-0 flex-wrap justify-center gap-x-4 gap-y-2 sm:justify-start native:justify-center">
            {LEGAL_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="whitespace-nowrap hover:text-navy-900 hover:underline hover:underline-offset-2"
              >
                {link.label}
              </Link>
            ))}
          </div>
          <p className="mt-3 native:mt-2">
            © {new Date().getFullYear()} {APP_NAME}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
