import Link from "next/link";
import { APP_NAME } from "@/lib/constants";
import {
  BulletList,
  FaqList,
  SeoSection,
} from "@/components/marketing/SeoPrimitives";
import { Button } from "@/components/ui/Button";
import type { CourthouseProfile } from "@/lib/directory/courthouse-profiles";
import { formatVerifiedDate } from "@/lib/directory";

export function CourthouseAtAGlance({ profile }: { profile: CourthouseProfile }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="rounded-lg border border-navy-100 bg-white p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-navy-500">
          Address
        </h2>
        <address className="mt-2 not-italic text-navy-900">
          {profile.streetAddress}
          <br />
          {profile.city}, NV {profile.postalCode}
        </address>
        {profile.phone ? (
          <p className="mt-2 text-sm text-navy-600">
            {profile.phoneLabel ? `${profile.phoneLabel}: ` : "Phone: "}
            <a
              href={`tel:${profile.phone.replace(/[^\d]/g, "")}`}
              className="font-medium text-navy-800 underline-offset-2 hover:underline"
            >
              {profile.phone}
            </a>
          </p>
        ) : null}
      </div>
      <div className="rounded-lg border border-navy-100 bg-white p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-navy-500">
          Hours (Pacific Time)
        </h2>
        <ul className="mt-2 space-y-2 text-sm text-navy-700">
          {profile.hours.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
      <div className="rounded-lg border border-navy-100 bg-white p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-navy-500">
          Case types heard
        </h2>
        <ul className="mt-2 space-y-1 text-sm text-navy-700">
          {profile.caseTypes.map((type) => (
            <li key={type}>{type}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function CourthouseDepartments({ profile }: { profile: CourthouseProfile }) {
  return (
    <>
      <div className="overflow-x-auto rounded-lg border border-navy-100 bg-white">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Departments at {profile.displayName}
          </caption>
          <thead className="bg-navy-50 text-navy-600">
            <tr>
              <th scope="col" className="px-4 py-2 font-medium">
                Calendar
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                Departments
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-100">
            {profile.departments.map((row) => (
              <tr key={row.label}>
                <th scope="row" className="px-4 py-3 font-medium text-navy-900">
                  {row.label}
                </th>
                <td className="px-4 py-3 text-navy-700">{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-navy-500">
        From the court&apos;s published directory as of{" "}
        {formatVerifiedDate(profile.lastVerified)}. Assignments change — the
        department on your hearing notice controls.
      </p>
      {profile.departmentsNote ? (
        <p className="mt-2 max-w-3xl text-sm text-navy-600">
          {profile.departmentsNote}
        </p>
      ) : null}
    </>
  );
}

export function CourthouseLogistics({ profile }: { profile: CourthouseProfile }) {
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div>
        <h3 className="font-semibold text-navy-900">Parking</h3>
        <div className="mt-3">
          <BulletList items={profile.parking} />
        </div>
      </div>
      <div>
        <h3 className="font-semibold text-navy-900">Transit</h3>
        <div className="mt-3">
          <BulletList items={profile.transit} />
        </div>
      </div>
    </div>
  );
}

export function CourthouseFilingAndRemote({
  profile,
}: {
  profile: CourthouseProfile;
}) {
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div>
        <h3 className="font-semibold text-navy-900">Remote appearances</h3>
        <div className="mt-3">
          <BulletList items={profile.remote} />
        </div>
      </div>
      <div>
        <h3 className="font-semibold text-navy-900">E-filing</h3>
        <div className="mt-3">
          <BulletList items={profile.eFiling} />
        </div>
      </div>
    </div>
  );
}

export function NeedAppearanceAttorneyCallout({
  courthouseName,
  coverageHref,
  recruitmentHref,
}: {
  courthouseName: string;
  coverageHref: string;
  recruitmentHref?: string;
}) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-col gap-4 rounded-lg border border-gold-500/40 bg-gold-500/5 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-navy-900">
            Need an appearance attorney at {courthouseName}?
          </h2>
          <p className="mt-2 max-w-2xl text-navy-600">
            Post the hearing in about two minutes. Nevada-licensed
            appearance attorneys who cover this courthouse are notified, and
            your card is charged only if one accepts.
            {recruitmentHref ? (
              <>
                {" "}
                Attorneys:{" "}
                <Link
                  href={recruitmentHref}
                  className="font-medium text-navy-800 underline-offset-2 hover:underline"
                >
                  see appearance jobs here
                </Link>
                .
              </>
            ) : null}
          </p>
        </div>
        <Link href={coverageHref} className="shrink-0">
          <Button size="lg">Post an appearance request</Button>
        </Link>
      </div>
    </section>
  );
}

export function CourthouseSources({ profile }: { profile: CourthouseProfile }) {
  return (
    <SeoSection title="Official sources" className="border-t border-navy-100">
      <ul className="space-y-2 text-sm">
        {profile.sources.map((source) => (
          <li key={source.url}>
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-navy-800 underline-offset-2 hover:underline"
            >
              {source.label}
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-navy-500">
        Last verified {formatVerifiedDate(profile.lastVerified)}. Court hours,
        parking, and assignments change; confirm with the court before your
        hearing. {APP_NAME} is not affiliated with the court.
      </p>
    </SeoSection>
  );
}

export function CourthouseFaq({ profile }: { profile: CourthouseProfile }) {
  return (
    <SeoSection
      title={`${profile.displayName} FAQ`}
      className="border-t border-navy-100"
    >
      <FaqList faqs={profile.faqs} />
    </SeoSection>
  );
}
