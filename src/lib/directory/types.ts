/** Statewide remote-appearance directory types. */

export type DirectoryCoverageLevel =
  /** Per-department join / check-in links curated in this directory. */
  | "department"
  /** County publishes instructions; no department-level links here yet. */
  | "county_instructions"
  /** Court sends the link with the hearing notice (or equivalent). */
  | "hearing_notice";

export type DirectoryWorkflow =
  | "check_in_portal"
  | "virtual_courtroom"
  | "official_instructions"
  | "hearing_notice";

export interface DirectoryCounty {
  slug: string;
  /** Must match NV_COUNTIES */
  name: string;
  coverageLevel: DirectoryCoverageLevel;
  coverageLabel: string;
  workflow: DirectoryWorkflow;
  workflowSummary: string;
  officialCourtUrl: string;
  /** Best official remote-appearance / virtual-hearing page when known. */
  remoteInstructionsUrl: string;
  /**
   * True when we have a dedicated remote-appearance / check-in page (not just
   * the court homepage). Public directory only lists these counties.
   */
  hasRemoteLink: boolean;
  sourceUrl: string;
  sourceLabel: string;
  lastVerified: string;
}

export interface DirectoryCourthouse {
  slug: string;
  countySlug: string;
  name: string;
  address: string;
}

export interface DirectoryDepartment {
  slug: string;
  code: string;
  name: string;
  judge?: string;
  countySlug: string;
  courthouseSlug: string;
  caseType: string;
  workflow: DirectoryWorkflow;
  /** Primary CTA — join, check in, or open instructions. */
  joinUrl: string;
  joinLabel: string;
  /** Pre-hearing steps published by the court. */
  steps: string[];
  sourceUrl: string;
  sourceLabel: string;
  lastVerified: string;
  notes?: string;
}
