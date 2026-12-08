import type { DirectoryCounty, DirectoryCoverageLevel, DirectoryWorkflow } from "./types";
import { formatCountyName } from "@/lib/constants";
import { countySlugFromName } from "./slugs";

const VERIFIED = "2026-11-30";

type CountySeed = {
  name: string;
  officialCourtUrl: string;
  remoteInstructionsUrl?: string;
  coverageLevel?: DirectoryCoverageLevel;
  workflow?: DirectoryWorkflow;
  coverageLabel?: string;
  workflowSummary?: string;
  sourceLabel?: string;
  lastVerified?: string;
};

function normalizeUrl(url: string): string {
  return url.replace(/\/+$/, "").toLowerCase();
}

function county(seed: CountySeed): DirectoryCounty {
  const remote =
    seed.remoteInstructionsUrl ?? seed.officialCourtUrl;
  const coverageLevel = seed.coverageLevel ?? "county_instructions";
  const workflow = seed.workflow ?? "official_instructions";
  const hasDedicatedRemoteUrl = Boolean(
    seed.remoteInstructionsUrl &&
      normalizeUrl(seed.remoteInstructionsUrl) !==
        normalizeUrl(seed.officialCourtUrl)
  );
  const hasRemoteLink =
    coverageLevel === "department" || hasDedicatedRemoteUrl;

  return {
    slug: countySlugFromName(seed.name),
    name: seed.name,
    coverageLevel,
    coverageLabel:
      seed.coverageLabel ??
      (coverageLevel === "department"
        ? "Department-level civil links"
        : coverageLevel === "hearing_notice"
          ? "Link usually on hearing notice"
          : "County instructions"),
    workflow,
    workflowSummary:
      seed.workflowSummary ??
      (coverageLevel === "hearing_notice"
        ? "Remote-appearance details usually come with the hearing notice or from the department or clerk. Confirm the current process with the court before your hearing."
        : "Follow the county’s published remote-appearance instructions. Confirm the current process on the official court site before your hearing."),
    officialCourtUrl: seed.officialCourtUrl,
    remoteInstructionsUrl: remote,
    hasRemoteLink,
    sourceUrl: remote,
    sourceLabel: seed.sourceLabel ?? `${formatCountyName(seed.name)} courts`,
    lastVerified: seed.lastVerified ?? VERIFIED,
  };
}

const NVCOURTS_DISTRICT = "https://nvcourts.gov/find_a_court/district_courts";

/**
 * All 17 Nevada counties (including Carson City) for the remote-appearance
 * directory. Clark and Washoe publish remote-appearance pages; the rural
 * districts send connection details with the hearing notice or on request.
 */
export const DIRECTORY_COUNTIES: readonly DirectoryCounty[] = [
  county({
    name: "Carson City",
    officialCourtUrl: "https://www.carsoncity.gov/government/departments-a-f/courts",
    coverageLevel: "hearing_notice",
    workflow: "hearing_notice",
    sourceLabel: "First Judicial District Court / Carson City Courts",
  }),
  county({
    name: "Churchill",
    officialCourtUrl: "https://www.churchillcountynv.gov/150/District-Court",
    coverageLevel: "hearing_notice",
    workflow: "hearing_notice",
    sourceLabel: "Tenth Judicial District Court",
  }),
  county({
    name: "Clark",
    officialCourtUrl: "https://www.clarkcountycourts.us/",
    remoteInstructionsUrl: "https://www.clarkcountycourts.us/remote-hearings/",
    workflowSummary:
      "Eighth Judicial District Court departments use Zoom for remote appearances. Each department's guideline page lists its Zoom details or says to contact the department; some require filing an audiovisual appearance request or notice first (Supreme Court Rules Part IX-B). Confirm the current process on the official court site before your hearing.",
    sourceLabel: "Eighth Judicial District Court – Remote Hearings",
    lastVerified: "2026-12-08",
  }),
  county({
    name: "Douglas",
    officialCourtUrl: "https://douglasdistrictcourt.com/",
    coverageLevel: "hearing_notice",
    workflow: "hearing_notice",
    sourceLabel: "Ninth Judicial District Court",
  }),
  county({
    name: "Elko",
    officialCourtUrl: "https://www.elkocountynv.net/your_government/district_courts/index.php",
    coverageLevel: "hearing_notice",
    workflow: "hearing_notice",
    sourceLabel: "Fourth Judicial District Court",
  }),
  county({
    name: "Esmeralda",
    officialCourtUrl: "https://www.nyecountynv.gov/295/District-Court",
    coverageLevel: "hearing_notice",
    workflow: "hearing_notice",
    sourceLabel: "Fifth Judicial District Court",
  }),
  county({
    name: "Eureka",
    officialCourtUrl: NVCOURTS_DISTRICT,
    coverageLevel: "hearing_notice",
    workflow: "hearing_notice",
    sourceLabel: "Seventh Judicial District Court (Nevada Judiciary listing)",
  }),
  county({
    name: "Humboldt",
    officialCourtUrl: "http://sixthjudicialdistrict.com/",
    coverageLevel: "hearing_notice",
    workflow: "hearing_notice",
    sourceLabel: "Sixth Judicial District Court",
  }),
  county({
    name: "Lander",
    officialCourtUrl: "https://www.eleventhjudicialdistrict.com/",
    coverageLevel: "hearing_notice",
    workflow: "hearing_notice",
    sourceLabel: "Eleventh Judicial District Court",
  }),
  county({
    name: "Lincoln",
    officialCourtUrl: NVCOURTS_DISTRICT,
    coverageLevel: "hearing_notice",
    workflow: "hearing_notice",
    sourceLabel: "Seventh Judicial District Court (Nevada Judiciary listing)",
  }),
  county({
    name: "Lyon",
    officialCourtUrl: "https://www.lyon-county.org/675/Third-Judicial-District-Court",
    coverageLevel: "hearing_notice",
    workflow: "hearing_notice",
    sourceLabel: "Third Judicial District Court",
  }),
  county({
    name: "Mineral",
    officialCourtUrl: "https://www.eleventhjudicialdistrict.com/",
    coverageLevel: "hearing_notice",
    workflow: "hearing_notice",
    sourceLabel: "Eleventh Judicial District Court",
  }),
  county({
    name: "Nye",
    officialCourtUrl: "https://www.nyecountynv.gov/295/District-Court",
    coverageLevel: "hearing_notice",
    workflow: "hearing_notice",
    sourceLabel: "Fifth Judicial District Court",
  }),
  county({
    name: "Pershing",
    officialCourtUrl: "https://www.eleventhjudicialdistrict.com/",
    coverageLevel: "hearing_notice",
    workflow: "hearing_notice",
    sourceLabel: "Eleventh Judicial District Court",
  }),
  county({
    name: "Storey",
    officialCourtUrl: NVCOURTS_DISTRICT,
    coverageLevel: "hearing_notice",
    workflow: "hearing_notice",
    sourceLabel: "First Judicial District Court (Nevada Judiciary listing)",
  }),
  county({
    name: "Washoe",
    officialCourtUrl: "https://www.washoecourts.com/",
    remoteInstructionsUrl: "https://www.washoecourts.com/OnlineHearings",
    workflow: "virtual_courtroom",
    coverageLabel: "Zoom links posted daily",
    workflowSummary:
      "The Second Judicial District Court lists hearings held on Zoom, with a Join on Zoom link for each, on its Online Hearings page. Log on 15 minutes early and follow the court's Zoom protocols. Confirm the current process on the official court site before your hearing.",
    sourceLabel: "Second Judicial District Court – Online Hearings",
    lastVerified: "2026-12-08",
  }),
  county({
    name: "White Pine",
    officialCourtUrl: NVCOURTS_DISTRICT,
    coverageLevel: "hearing_notice",
    workflow: "hearing_notice",
    sourceLabel: "Seventh Judicial District Court (Nevada Judiciary listing)",
  }),
];

export function getDirectoryCounty(slug: string): DirectoryCounty | undefined {
  return DIRECTORY_COUNTIES.find((c) => c.slug === slug);
}

export function getPublicDirectoryCounties(): DirectoryCounty[] {
  return DIRECTORY_COUNTIES.filter((c) => c.hasRemoteLink);
}

export function getPendingDirectoryCounties(): DirectoryCounty[] {
  return DIRECTORY_COUNTIES.filter((c) => !c.hasRemoteLink);
}

export function getAllDirectoryCountySlugs(): string[] {
  return DIRECTORY_COUNTIES.map((c) => c.slug);
}

export function getPublicDirectoryCountySlugs(): string[] {
  return getPublicDirectoryCounties().map((c) => c.slug);
}
