import {
  getCourthouseProfile,
  getCourthouseProfilesForCounty,
} from "@/lib/directory/courthouse-profiles";
import {
  countySlugFromName,
  getDirectoryCounty,
  getDirectoryCourthouse,
  listCourthousesForCounty,
} from "@/lib/directory";
import type { DirectoryCounty } from "@/lib/directory/types";
import { COUNTY_SEO_PAGES, type CountySeoPage } from "@/lib/seo/counties";
import { getCourthouseSeoBySlug } from "@/lib/seo/courthouses";
import { formatCountyName } from "@/lib/constants";
import { WC_VENUES, wcVenuesForCounty } from "@/lib/seo/wc-hearings";

export type RelatedLink = { href: string; label: string; description?: string };

export function directoryCourthouseHref(countySlug: string, courthouseSlug: string) {
  return `/courtroom-directory/${countySlug}/${courthouseSlug}`;
}

export function countySeoPageForDirectoryCounty(
  county: Pick<DirectoryCounty, "name">
): CountySeoPage | undefined {
  return COUNTY_SEO_PAGES.find((c) => c.countyKey === county.name);
}

/**
 * Splits "75 Court St., Reno, NV 89501" into parts for structured data.
 * Returns undefined for addresses without a Nevada ZIP.
 */
export function parseDirectoryAddress(address: string):
  | { streetAddress: string; city: string; postalCode: string }
  | undefined {
  const match = address.match(/^(.*),\s*([^,]+),\s*NV\s+(\d{5})(?:-\d{4})?$/);
  if (!match) return undefined;
  return { streetAddress: match[1], city: match[2], postalCode: match[3] };
}

const DEFAULT_WORKFLOW_PREFIX = "Follow the county’s published remote-appearance instructions.";

function listJoin(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/**
 * Meta description for /courtroom-directory/[county]. Counties that only have
 * the generic workflow summary get a description built from their own
 * courthouse cities so no two county pages share one.
 */
export function countyDirectoryDescription(county: DirectoryCounty): string {
  const custom = `${county.workflowSummary} Free directory with official sources and last-verified dates.`;
  if (!county.workflowSummary.startsWith(DEFAULT_WORKFLOW_PREFIX) && custom.length <= 170) {
    return custom;
  }
  const courthouses = listCourthousesForCounty(county.slug);
  const cities = [
    ...new Set(
      courthouses
        .map((c) => parseDirectoryAddress(c.address)?.city)
        .filter((city): city is string => Boolean(city))
    ),
  ];
  const where =
    cities.length > 3
      ? `${cities.slice(0, 3).join(", ")} and ${cities.length - 3} more`
      : listJoin(cities);
  const count =
    courthouses.length === 1 ? "its courthouse" : `${courthouses.length} courthouses`;
  return `${formatCountyName(county.name)} court remote appearance information for ${count}${where ? ` in ${where}` : ""}, with official sources and on-demand appearance attorneys.`;
}

/** Other public county directories near a county, via the county SEO pages. */
export function nearbyDirectoryCounties(county: DirectoryCounty): DirectoryCounty[] {
  const seoCounty = countySeoPageForDirectoryCounty(county);
  return (seoCounty?.nearbyCountySlugs ?? []).flatMap((slug) => {
    const nearby = COUNTY_SEO_PAGES.find((c) => c.slug === slug);
    const dir = nearby
      ? getDirectoryCounty(countySlugFromName(nearby.countyKey))
      : undefined;
    return dir?.hasRemoteLink ? [dir] : [];
  });
}

/** Related links shown on a directory courthouse page. */
export function relatedLinksForCourthouse(
  countySlug: string,
  courthouseSlug: string
): {
  nearby: RelatedLink[];
  siblings: RelatedLink[];
  wc: RelatedLink[];
  more: RelatedLink[];
} {
  const county = getDirectoryCounty(countySlug);
  const profile = getCourthouseProfile(countySlug, courthouseSlug);
  if (!county) return { nearby: [], siblings: [], wc: [], more: [] };

  const nearby: RelatedLink[] = (profile?.nearby ?? []).flatMap((n) => {
    const court = getDirectoryCourthouse(countySlug, n.courthouseSlug);
    return court
      ? [{ href: directoryCourthouseHref(countySlug, court.slug), label: court.name, description: n.note }]
      : [];
  });
  const nearbyHrefs = new Set(nearby.map((n) => n.href));

  const profiled = new Set(
    getCourthouseProfilesForCounty(countySlug).map((p) => p.courthouseSlug)
  );
  const siblings = listCourthousesForCounty(countySlug)
    .filter((c) => c.slug !== courthouseSlug)
    .map((c) => ({
      href: directoryCourthouseHref(countySlug, c.slug),
      label: c.name,
      description: profiled.has(c.slug) ? `Full guide · ${c.address}` : c.address,
    }))
    .filter((link) => !nearbyHrefs.has(link.href))
    .sort((a, b) => Number(b.description.startsWith("Full guide")) - Number(a.description.startsWith("Full guide")))
    .slice(0, 9);

  const wcSlugs = profile?.wcVenueSlugs.length
    ? profile.wcVenueSlugs
    : wcVenuesForCounty(county.name).map((v) => v.slug);
  const wc = wcSlugs.flatMap((slug) => {
    const venue = WC_VENUES.find((v) => v.slug === slug);
    return venue
      ? [
          {
            href: `/workers-compensation-hearing-representative/${venue.slug}`,
            label: venue.name,
            description: venue.address,
          },
        ]
      : [];
  });

  const more: RelatedLink[] = [];
  const seoCounty = countySeoPageForDirectoryCounty(county);
  if (seoCounty) {
    more.push({
      href: `/counties/${seoCounty.slug}`,
      label: `Hire an appearance attorney in ${formatCountyName(county.name)}`,
      description: "Pricing, lead time, and courthouses",
    });
  }
  if (profile?.recruitmentSlug && getCourthouseSeoBySlug(profile.recruitmentSlug)) {
    more.push({
      href: `/courthouse/${profile.recruitmentSlug}`,
      label: `Appearance attorney jobs at ${profile.displayName}`,
      description: "For attorneys: keep 100% of the posted fee",
    });
  }
  more.push({
    href: `/courtroom-directory/${county.slug}`,
    label: `${formatCountyName(county.name)} remote appearance directory`,
    description: county.coverageLabel,
  });

  return { nearby, siblings, wc, more };
}
