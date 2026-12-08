import type { MetadataRoute } from "next";
import {
  getPublicDirectoryCounties,
  listCourthouseParams,
  listDepartmentParams,
} from "@/lib/directory";
import { getCourthouseProfile } from "@/lib/directory/courthouse-profiles";
import { COUNTY_SEO_PAGES } from "@/lib/seo/counties";
import { COURTHOUSE_SEO_PAGES } from "@/lib/seo/courthouses";
import { HEARING_SEO_PAGES } from "@/lib/seo/hearings";
import { JOB_MARKETS } from "@/lib/seo/jobs";
import { absoluteUrl } from "@/lib/seo/site";
import { WC_VENUES } from "@/lib/seo/wc-hearings";

const CORE_PATHS = [
  "/",
  "/courtroom-directory",
  "/appearance-attorney-jobs",
  "/how-much-do-appearance-attorneys-make",
  "/per-diem-attorney-nevada",
  "/freelance-attorney-nevada",
  "/workers-compensation-hearing-representative",
  "/court-appearance-coverage",
  "/deposition-coverage",
  "/last-minute-appearance-attorney",
  "/appearance-attorney-pricing",
  "/counties",
  "/hearings",
  "/contact",
  "/feedback",
  "/terms",
  "/privacy",
  "/sms",
] as const;

/** Markets where we are short on attorneys get a crawl-priority bump. */
const PRIORITY_RECRUITING_MARKETS = new Set(["clark-county", "washoe-county"]);

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  const core = CORE_PATHS.map((path) => ({
    url: absoluteUrl(path),
    lastModified,
    changeFrequency: "weekly" as const,
    priority:
      path === "/"
        ? 1
        : path === "/courtroom-directory"
          ? 0.95
          : path === "/appearance-attorney-jobs" ||
              path === "/how-much-do-appearance-attorneys-make" ||
              path === "/per-diem-attorney-nevada" ||
              path === "/freelance-attorney-nevada" ||
              path === "/workers-compensation-hearing-representative"
            ? 0.9
            : 0.8,
  }));

  const directoryCounties = getPublicDirectoryCounties().map((c) => ({
    url: absoluteUrl(`/courtroom-directory/${c.slug}`),
    lastModified,
    changeFrequency: "weekly" as const,
    priority: c.coverageLevel === "department" ? 0.85 : 0.65,
  }));

  const directoryCourthouses = listCourthouseParams().map((p) => ({
    url: absoluteUrl(`/courtroom-directory/${p.countySlug}/${p.courthouseSlug}`),
    lastModified,
    changeFrequency: "weekly" as const,
    priority: getCourthouseProfile(p.countySlug, p.courthouseSlug) ? 0.85 : 0.6,
  }));

  const directoryDepartments = listDepartmentParams().map((p) => ({
    url: absoluteUrl(
      `/courtroom-directory/${p.countySlug}/${p.courthouseSlug}/${p.deptSlug}`
    ),
    lastModified,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  // Attorney recruitment is the primary SEO audience.
  const jobMarkets = JOB_MARKETS.map((m) => ({
    url: absoluteUrl(`/appearance-attorney-jobs/${m.slug}`),
    lastModified,
    changeFrequency: "weekly" as const,
    priority: PRIORITY_RECRUITING_MARKETS.has(m.slug) ? 0.85 : 0.75,
  }));

  const courthouseRecruitment = COURTHOUSE_SEO_PAGES.map((c) => ({
    url: absoluteUrl(`/courthouse/${c.slug}`),
    lastModified,
    changeFrequency: "weekly" as const,
    priority: 0.72,
  }));

  const counties = COUNTY_SEO_PAGES.map((c) => ({
    url: absoluteUrl(`/counties/${c.slug}`),
    lastModified,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const hearings = HEARING_SEO_PAGES.map((h) => ({
    url: absoluteUrl(`/hearings/${h.slug}`),
    lastModified,
    changeFrequency: "monthly" as const,
    priority: 0.55,
  }));

  const wcVenues = WC_VENUES.map((venue) => ({
    url: absoluteUrl(`/workers-compensation-hearing-representative/${venue.slug}`),
    lastModified,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [
    ...core,
    ...directoryCounties,
    ...directoryCourthouses,
    ...directoryDepartments,
    ...jobMarkets,
    ...courthouseRecruitment,
    ...wcVenues,
    ...counties,
    ...hearings,
  ];
}
