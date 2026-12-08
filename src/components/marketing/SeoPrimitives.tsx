import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { APP_GUARANTEE } from "@/lib/constants";

export function MarketingShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}

export function SeoHero({
  eyebrow,
  title,
  description,
  primaryCta = { href: "/signup?role=firm", label: "Request coverage" },
  secondaryCta,
  /** Firm-facing guarantee by default; hide on attorney recruiting pages. */
  showGuarantee = true,
  guaranteeText = APP_GUARANTEE,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  primaryCta?: { href: string; label: string };
  secondaryCta?: { href: string; label: string };
  showGuarantee?: boolean;
  guaranteeText?: string;
}) {
  return (
    <section className="border-b border-navy-100 bg-gradient-to-b from-navy-50 to-white">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:py-16">
        {eyebrow ? (
          <p className="mb-3 text-sm font-medium uppercase tracking-wide text-gold-600">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
          {title}
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-navy-600">{description}</p>
        {showGuarantee ? (
          <p className="mt-3 text-base font-semibold text-gold-600">{guaranteeText}</p>
        ) : null}
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={primaryCta.href}>
            <Button size="lg">{primaryCta.label}</Button>
          </Link>
          {secondaryCta ? (
            <Link href={secondaryCta.href}>
              <Button variant="outline" size="lg">
                {secondaryCta.label}
              </Button>
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function SeoSection({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`mx-auto max-w-6xl px-4 py-12 ${className}`}>
      {title ? (
        <h2 className="text-2xl font-bold tracking-tight text-navy-900">{title}</h2>
      ) : null}
      <div className={title ? "mt-6" : ""}>{children}</div>
    </section>
  );
}

export function SeoCtaBand({
  title,
  description,
  primaryHref = "/signup?role=firm",
  primaryLabel = "Get started",
  secondaryHref,
  secondaryLabel,
}: {
  title: string;
  description: string;
  primaryHref?: string;
  primaryLabel?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
}) {
  return (
    <section className="bg-navy-900 py-14 text-white">
      <div className="mx-auto max-w-3xl px-4 text-center">
        <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
        <p className="mt-3 text-navy-200">{description}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href={primaryHref}>
            <Button variant="secondary" size="lg">
              {primaryLabel}
            </Button>
          </Link>
          {secondaryHref && secondaryLabel ? (
            <Link
              href={secondaryHref}
              className="text-sm font-medium text-gold-400 hover:text-gold-400/90"
            >
              {secondaryLabel}
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** Firm-side hire prompt for attorney-facing recruiting pages. */
export function HireCallout({
  place = "Nevada",
  learnMoreHref = "/court-appearance-coverage",
}: {
  place?: string;
  learnMoreHref?: string;
}) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-col gap-4 rounded-lg border border-gold-500/40 bg-gold-500/5 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-navy-900">
            Need coverage instead? Hire an appearance attorney in {place}.
          </p>
          <p className="mt-1 text-sm text-navy-600">
            Post a hearing or deposition in about two minutes. Your card is
            saved, but you&apos;re charged only when an attorney accepts.{" "}
            <Link
              href={learnMoreHref}
              className="font-medium text-navy-800 underline-offset-2 hover:underline"
            >
              How coverage works
            </Link>
          </p>
        </div>
        <Link href="/signup?role=firm" className="shrink-0">
          <Button variant="outline">Hire an appearance attorney</Button>
        </Link>
      </div>
    </section>
  );
}

export function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2 text-navy-700">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-500" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function FaqList({
  faqs,
}: {
  faqs: { question: string; answer: string }[];
}) {
  return (
    <dl className="space-y-6">
      {faqs.map((faq) => (
        <div key={faq.question}>
          <dt className="font-semibold text-navy-900">{faq.question}</dt>
          <dd className="mt-2 text-navy-600">{faq.answer}</dd>
        </div>
      ))}
    </dl>
  );
}

export function LinkGrid({
  links,
}: {
  links: { href: string; label: string; description?: string }[];
}) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {links.map((link) => (
        <li key={link.href}>
          <Link
            href={link.href}
            className="block rounded-lg border border-navy-100 bg-white px-4 py-3 transition hover:border-navy-200 hover:bg-navy-50"
          >
            <span className="font-medium text-navy-900">{link.label}</span>
            {link.description ? (
              <span className="mt-1 block text-sm text-navy-500">
                {link.description}
              </span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}
