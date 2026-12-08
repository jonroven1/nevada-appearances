import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { absoluteUrl } from "@/lib/seo/site";

describe("sitemap", () => {
  const urls = new Set(sitemap().map((entry) => entry.url));

  it.each([
    "/appearance-attorney-jobs/clark-county",
    "/appearance-attorney-jobs/washoe-county",
    "/appearance-attorney-jobs/carson-city",
    "/counties/clark-county",
    "/counties/washoe-county",
    "/counties/carson-city",
    "/courthouse/regional-justice-center",
    "/courthouse/second-judicial-district-court",
    "/courtroom-directory/clark",
    "/courtroom-directory/washoe",
    "/courtroom-directory/clark/eighth-judicial-district-court-regional-justice-center",
    "/courtroom-directory/washoe/second-judicial-district-court",
    "/workers-compensation-hearing-representative/las-vegas",
    "/workers-compensation-hearing-representative/carson-city",
    "/per-diem-attorney-nevada",
    "/freelance-attorney-nevada",
  ])("includes %s", (path) => {
    expect(urls.has(absoluteUrl(path))).toBe(true);
  });

  it("has no California pages", () => {
    for (const url of urls) {
      expect(url).not.toMatch(/california|los-angeles|wcab/i);
    }
  });

  it("has no duplicate URLs", () => {
    expect(urls.size).toBe(sitemap().length);
  });
});

describe("SEO cross-links", () => {
  it("only references existing county and courthouse pages", async () => {
    const { COUNTY_SEO_PAGES, getCountyBySlug } = await import("@/lib/seo/counties");
    const { COURTHOUSE_SEO_PAGES, getCourthouseSeoBySlug } = await import(
      "@/lib/seo/courthouses"
    );
    const { JOB_MARKETS, getJobMarketBySlug } = await import("@/lib/seo/jobs");

    for (const market of JOB_MARKETS) {
      for (const slug of market.countySlugs) {
        expect(getCountyBySlug(slug), `${market.slug} → ${slug}`).toBeDefined();
      }
    }
    for (const county of COUNTY_SEO_PAGES) {
      for (const slug of county.nearbyCountySlugs ?? []) {
        expect(getCountyBySlug(slug), `${county.slug} → ${slug}`).toBeDefined();
      }
      for (const court of county.courthouses) {
        if (court.courthouseSeoSlug) {
          expect(getCourthouseSeoBySlug(court.courthouseSeoSlug)?.countySlug).toBe(
            county.slug
          );
        }
      }
    }
    for (const courthouse of COURTHOUSE_SEO_PAGES) {
      expect(getCountyBySlug(courthouse.countySlug), courthouse.slug).toBeDefined();
      expect(getJobMarketBySlug(courthouse.jobMarketSlug), courthouse.slug).toBeDefined();
    }
  });
});

describe("county job market lookup", () => {
  it("prefers a county's own market over a regional one", async () => {
    const { getJobMarketForCounty } = await import("@/lib/seo/jobs");
    expect(getJobMarketForCounty("clark-county")?.slug).toBe("clark-county");
    expect(getJobMarketForCounty("carson-city")?.slug).toBe("carson-city");
    expect(getJobMarketForCounty("douglas-county")?.slug).toBe("carson-city");
    expect(getJobMarketForCounty("lyon-county")?.slug).toBe("carson-city");
  });
});
