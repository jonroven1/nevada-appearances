import type { OpeningHours } from "@/lib/seo/jsonld";

/**
 * In-depth guides for the most-searched courthouses. Every fact here comes
 * from the official court source listed in `sources` as of `lastVerified`.
 * Department lists come from the court's own directory and change when
 * judges rotate — keep `lastVerified` honest when editing.
 */
export interface CourthouseProfile {
  countySlug: string;
  courthouseSlug: string;
  /** The name people search for, e.g. "Regional Justice Center". */
  displayName: string;
  seoTitle: string;
  seoDescription: string;
  heading: string;
  intro: string;
  courtName: string;
  streetAddress: string;
  city: string;
  postalCode: string;
  phone?: string;
  /** What the phone number reaches, when it is a division line. */
  phoneLabel?: string;
  /** Plain-language hours, always Pacific Time. */
  hours: string[];
  openingHours: OpeningHours[];
  caseTypes: string[];
  departments: { label: string; value: string }[];
  departmentsNote?: string;
  parking: string[];
  transit: string[];
  eFiling: string[];
  remote: string[];
  officialUrl: string;
  sources: { label: string; url: string }[];
  /** /courthouse/[slug] attorney-jobs page for the same building. */
  recruitmentSlug?: string;
  /** Other directory courthouse pages (same county) worth linking. */
  nearby: { courthouseSlug: string; note: string }[];
  /** Related courts without a directory page (text only). */
  nearbyText?: string[];
  /** /workers-compensation-hearing-representative/[slug] venues. */
  wcVenueSlugs: string[];
  hearingSlugs: string[];
  faqs: { question: string; answer: string }[];
  lastVerified: string;
}

/**
 * No Nevada courthouse guides yet. Add one only with facts verified against the
 * court's own pages (hours, parking, departments) and an honest lastVerified.
 */
export const COURTHOUSE_PROFILES: readonly CourthouseProfile[] = [];

export function getCourthouseProfile(
  countySlug: string,
  courthouseSlug: string
): CourthouseProfile | undefined {
  return COURTHOUSE_PROFILES.find(
    (p) => p.countySlug === countySlug && p.courthouseSlug === courthouseSlug
  );
}

export function getCourthouseProfilesForCounty(
  countySlug: string
): CourthouseProfile[] {
  return COURTHOUSE_PROFILES.filter((p) => p.countySlug === countySlug);
}

export function getCourthouseProfileByRecruitmentSlug(
  recruitmentSlug: string
): CourthouseProfile | undefined {
  return COURTHOUSE_PROFILES.find((p) => p.recruitmentSlug === recruitmentSlug);
}
