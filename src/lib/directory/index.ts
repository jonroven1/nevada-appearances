import { COURTHOUSES } from "@/lib/courthouses";
import {
  getDirectoryCounty,
  getPublicDirectoryCounties,
} from "./counties";
import { courthouseSlugFromName } from "./slugs";
import type { DirectoryCourthouse, DirectoryDepartment } from "./types";

export type {
  DirectoryCounty,
  DirectoryCourthouse,
  DirectoryDepartment,
  DirectoryCoverageLevel,
  DirectoryWorkflow,
} from "./types";

export {
  DIRECTORY_COUNTIES,
  getDirectoryCounty,
  getAllDirectoryCountySlugs,
  getPublicDirectoryCounties,
  getPendingDirectoryCounties,
  getPublicDirectoryCountySlugs,
} from "./counties";

export { slugify, countySlugFromName, courthouseSlugFromName } from "./slugs";

/**
 * Hand-curated courthouse and department entries (per-department remote links).
 * None yet for Nevada — courthouses come from `src/lib/courthouses.ts`.
 */
const CURATED_COURTHOUSES: readonly DirectoryCourthouse[] = [];

const CURATED_DEPARTMENTS: readonly DirectoryDepartment[] = [];

export function getCuratedCourthouses(
  countySlug: string
): DirectoryCourthouse[] {
  return CURATED_COURTHOUSES.filter((c) => c.countySlug === countySlug);
}

export function getDirectoryCourthouse(
  countySlug: string,
  courthouseSlug: string
): DirectoryCourthouse | undefined {
  const curated = CURATED_COURTHOUSES.find(
    (c) => c.countySlug === countySlug && c.slug === courthouseSlug
  );
  if (curated) return curated;

  const county = getDirectoryCounty(countySlug);
  if (!county) return undefined;

  const match = COURTHOUSES.find(
    (c) =>
      c.county === county.name &&
      courthouseSlugFromName(c.name) === courthouseSlug
  );
  if (!match) return undefined;

  return {
    slug: courthouseSlug,
    countySlug,
    name: match.name,
    address: match.address,
  };
}

/** Courthouses shown on a county directory page. */
export function listCourthousesForCounty(
  countySlug: string
): DirectoryCourthouse[] {
  const curated = getCuratedCourthouses(countySlug);
  if (curated.length > 0) return [...curated];

  const county = getDirectoryCounty(countySlug);
  if (!county) return [];

  return COURTHOUSES.filter((c) => c.county === county.name).map((c) => ({
    slug: courthouseSlugFromName(c.name),
    countySlug,
    name: c.name,
    address: c.address,
  }));
}

export function getDepartmentsForCourthouse(
  countySlug: string,
  courthouseSlug: string
): DirectoryDepartment[] {
  return CURATED_DEPARTMENTS.filter(
    (d) => d.countySlug === countySlug && d.courthouseSlug === courthouseSlug
  );
}

export function getDirectoryDepartment(
  countySlug: string,
  courthouseSlug: string,
  deptSlug: string
): DirectoryDepartment | undefined {
  return CURATED_DEPARTMENTS.find(
    (d) =>
      d.countySlug === countySlug &&
      d.courthouseSlug === courthouseSlug &&
      d.slug === deptSlug
  );
}

export function getDepartmentsForCounty(
  countySlug: string
): DirectoryDepartment[] {
  return CURATED_DEPARTMENTS.filter((d) => d.countySlug === countySlug);
}

export function listDepartmentParams(): Array<{
  countySlug: string;
  courthouseSlug: string;
  deptSlug: string;
}> {
  return CURATED_DEPARTMENTS.map((d) => ({
    countySlug: d.countySlug,
    courthouseSlug: d.courthouseSlug,
    deptSlug: d.slug,
  }));
}

export function listCourthouseParams(): Array<{
  countySlug: string;
  courthouseSlug: string;
}> {
  const fromCurated = CURATED_COURTHOUSES.map((c) => ({
    countySlug: c.countySlug,
    courthouseSlug: c.slug,
  }));

  const fromStatewide = getPublicDirectoryCounties().flatMap((county) => {
    if (county.coverageLevel === "department") return [];
    return COURTHOUSES.filter((c) => c.county === county.name).map((c) => ({
      countySlug: county.slug,
      courthouseSlug: courthouseSlugFromName(c.name),
    }));
  });

  const seen = new Set<string>();
  const out: Array<{ countySlug: string; courthouseSlug: string }> = [];
  for (const row of [...fromCurated, ...fromStatewide]) {
    const key = `${row.countySlug}/${row.courthouseSlug}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

export function coverageRequestHref(input: {
  county?: string;
  courthouse?: string;
  department?: string;
}): string {
  const params = new URLSearchParams();
  params.set("role", "firm");
  if (input.county) params.set("county", input.county);
  if (input.courthouse) params.set("court", input.courthouse);
  if (input.department) params.set("department", input.department);
  params.set("from", "courtroom-directory");
  return `/signup?${params.toString()}`;
}

export function formatVerifiedDate(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}
