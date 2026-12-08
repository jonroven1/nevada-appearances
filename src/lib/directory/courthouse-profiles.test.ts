import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { FOOTER_COURTHOUSE_LINKS } from "@/components/layout/Footer";
import {
  getDirectoryCounty,
  getDirectoryCourthouse,
  getPublicDirectoryCounties,
  listCourthouseParams,
  listCourthousesForCounty,
} from "@/lib/directory";
import { COURTHOUSE_PROFILES } from "@/lib/directory/courthouse-profiles";
import {
  countyDirectoryDescription,
  parseDirectoryAddress,
} from "@/lib/directory/related";
import { getCourthouseSeoBySlug } from "@/lib/seo/courthouses";
import { getHearingBySlug, HEARING_SEO_PAGES } from "@/lib/seo/hearings";
import { absoluteUrl } from "@/lib/seo/site";
import { getWcVenueBySlug } from "@/lib/seo/wc-hearings";
import nextConfig from "../../../next.config";

describe("courthouse profiles", () => {
  it.skipIf(COURTHOUSE_PROFILES.length === 0).each(COURTHOUSE_PROFILES.map((p) => [`${p.countySlug}/${p.courthouseSlug}`, p] as const))(
    "%s references existing pages",
    (_key, profile) => {
      expect(getDirectoryCounty(profile.countySlug)?.hasRemoteLink).toBe(true);
      expect(getDirectoryCourthouse(profile.countySlug, profile.courthouseSlug)).toBeDefined();
      for (const n of profile.nearby) {
        expect(
          getDirectoryCourthouse(profile.countySlug, n.courthouseSlug),
          n.courthouseSlug
        ).toBeDefined();
      }
      for (const slug of profile.wcVenueSlugs) {
        expect(getWcVenueBySlug(slug), slug).toBeDefined();
      }
      for (const slug of profile.hearingSlugs) {
        expect(getHearingBySlug(slug), slug).toBeDefined();
      }
      if (profile.recruitmentSlug) {
        expect(getCourthouseSeoBySlug(profile.recruitmentSlug)).toBeDefined();
      }
      expect(profile.seoDescription.length).toBeLessThanOrEqual(200);
      expect(profile.faqs.length).toBeGreaterThan(0);
      expect(profile.sources.length).toBeGreaterThan(0);
    }
  );

  it("are all in the sitemap", () => {
    const urls = new Set(sitemap().map((e) => e.url));
    for (const p of COURTHOUSE_PROFILES) {
      expect(urls.has(absoluteUrl(`/courtroom-directory/${p.countySlug}/${p.courthouseSlug}`))).toBe(true);
    }
  });

  it("have unique titles and descriptions", () => {
    expect(new Set(COURTHOUSE_PROFILES.map((p) => p.seoTitle)).size).toBe(COURTHOUSE_PROFILES.length);
    expect(new Set(COURTHOUSE_PROFILES.map((p) => p.seoDescription)).size).toBe(
      COURTHOUSE_PROFILES.length
    );
  });

  it("back every footer courthouse link", () => {
    const urls = new Set(sitemap().map((e) => e.url));
    for (const link of FOOTER_COURTHOUSE_LINKS) {
      expect(urls.has(absoluteUrl(link.href)), link.href).toBe(true);
    }
  });

  it("back every hearing courthouse guide link", () => {
    for (const hearing of HEARING_SEO_PAGES) {
      for (const g of hearing.courthouseGuides ?? []) {
        expect(getDirectoryCourthouse(g.countySlug, g.courthouseSlug), g.courthouseSlug).toBeDefined();
      }
    }
  });
});

describe("directory meta descriptions", () => {
  it("are unique across county pages", () => {
    const descriptions = getPublicDirectoryCounties().map(countyDirectoryDescription);
    expect(new Set(descriptions).size).toBe(descriptions.length);
  });

  it("name the county's own court cities", () => {
    expect(countyDirectoryDescription(getDirectoryCounty("clark")!)).toContain("Las Vegas");
    expect(countyDirectoryDescription(getDirectoryCounty("washoe")!)).toContain("Reno");
  });

  it("list every courthouse page once", () => {
    const keys = listCourthouseParams().map((p) => `${p.countySlug}/${p.courthouseSlug}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("include the Regional Justice Center and Family Division in Clark County", () => {
    const slugs = listCourthousesForCounty("clark").map((c) => c.slug);
    expect(slugs).toEqual(
      expect.arrayContaining([
        "eighth-judicial-district-court-regional-justice-center",
        "eighth-judicial-district-court-family-division-family-courts-and-services-center",
        "las-vegas-justice-court-regional-justice-center",
      ])
    );
  });
});

describe("parseDirectoryAddress", () => {
  it("splits street, city, and ZIP", () => {
    expect(parseDirectoryAddress("911 Harvey Way, 2nd Floor, Yerington, NV 89447")).toEqual({
      streetAddress: "911 Harvey Way, 2nd Floor",
      city: "Yerington",
      postalCode: "89447",
    });
  });

  it("returns undefined without a ZIP", () => {
    expect(parseDirectoryAddress("Goldfield, NV (see the county court page)")).toBeUndefined();
  });
});

describe("next.config", () => {
  it("permanently redirects www to the apex domain", async () => {
    const redirects = await nextConfig.redirects!();
    const www = redirects.find((r) =>
      r.has?.some((h) => h.type === "host" && h.value === "www.nevadaappearances.com")
    );
    expect(www).toMatchObject({
      source: "/:path*",
      destination: "https://nevadaappearances.com/:path*",
      permanent: true,
    });
  });

  it("sends HSTS on every route", async () => {
    const headers = await nextConfig.headers!();
    const all = headers.find((h) => h.source === "/:path*");
    expect(all?.headers.find((h) => h.key === "Strict-Transport-Security")?.value).toMatch(
      /max-age=\d{8,}/
    );
  });
});
