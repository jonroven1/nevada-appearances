import { APP_NAME, APP_TAGLINE, formatCountyName } from "@/lib/constants";
import { nevadaCourtHolidays } from "@/lib/court-holidays";
import { getPublicDirectoryCounties } from "@/lib/directory";
import { COUNTY_SEO_PAGES } from "@/lib/seo/counties";
import { COURTHOUSE_SEO_PAGES } from "@/lib/seo/courthouses";
import { JOB_MARKETS } from "@/lib/seo/jobs";
import { SITE_URL } from "@/lib/seo/site";
import { WC_VENUES } from "@/lib/seo/wc-hearings";

export function GET() {
  const year = new Date().getFullYear();
  const lines = (items: string[]) => items.map((item) => `- ${item}`).join("\n");
  const body = `# ${APP_NAME}

> ${APP_TAGLINE}. Nevada-licensed attorneys cover court appearances, depositions, and workers’ compensation hearings. Hiring firms pay only if an attorney accepts.

${SITE_URL}

## Services

- Free remote appearance directory (county → courthouse): ${SITE_URL}/courtroom-directory
${lines(
  getPublicDirectoryCounties().map(
    (c) => `${formatCountyName(c.name)} remote appearances (${c.sourceLabel}): ${SITE_URL}/courtroom-directory/${c.slug}`
  )
)}
- Court appearance coverage for Nevada state and federal hearings: ${SITE_URL}/court-appearance-coverage
- Deposition coverage, in person and remote: ${SITE_URL}/deposition-coverage
- Last-minute and same-day coverage: ${SITE_URL}/last-minute-appearance-attorney
- Appearance attorney pricing: ${SITE_URL}/appearance-attorney-pricing
- Coverage by county: ${SITE_URL}/counties
- Coverage by hearing type: ${SITE_URL}/hearings

## For attorneys

- Appearance attorney jobs (live open requests): ${SITE_URL}/appearance-attorney-jobs
- How much do appearance attorneys make in Nevada: ${SITE_URL}/how-much-do-appearance-attorneys-make
- Per diem attorney work: ${SITE_URL}/per-diem-attorney-nevada
- Freelance and contract appearance work, including remote assignments: ${SITE_URL}/freelance-attorney-nevada
- Workers’ compensation hearing jobs (Nevada Hearings Division — Hearing and Appeals Officers): ${SITE_URL}/workers-compensation-hearing-representative
${lines(JOB_MARKETS.map((m) => `${m.label} appearance attorney jobs: ${SITE_URL}/appearance-attorney-jobs/${m.slug}`))}
- Attorneys keep 100% of the posted fee; hiring firms pay a separate flat booking fee. The firm is charged at acceptance; the attorney's fee is released after the appearance and the attorney's appearance report are completed.
- Every attorney is verified by hand against the State Bar of Nevada directory before they can accept jobs.

## Key courthouse recruitment pages

${lines(COURTHOUSE_SEO_PAGES.map((c) => `${c.name} (${c.address}): ${SITE_URL}/courthouse/${c.slug}`))}

## Workers’ compensation hearing offices

${lines(WC_VENUES.map((v) => `${v.name} (${v.address}): ${SITE_URL}/workers-compensation-hearing-representative/${v.slug}`))}

## Hiring pages by county

${lines(COUNTY_SEO_PAGES.map((c) => `${c.name} appearance attorney: ${SITE_URL}/counties/${c.slug}`))}

## Nevada court holidays ${year} (NRS 236.015; state courts closed)

${lines(nevadaCourtHolidays(year).map((h) => `${h.date}: ${h.name}`))}
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
