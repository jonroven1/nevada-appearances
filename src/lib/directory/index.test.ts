import { describe, expect, it } from "vitest";
import { NV_COUNTIES } from "@/lib/constants";
import {
  DIRECTORY_COUNTIES,
  getPendingDirectoryCounties,
  getPublicDirectoryCounties,
  listCourthousesForCounty,
  listDepartmentParams,
} from "@/lib/directory";

describe("remote appearance directory", () => {
  it("lists all 17 Nevada counties (including Carson City) matching NV_COUNTIES", () => {
    expect(DIRECTORY_COUNTIES).toHaveLength(17);
    expect(DIRECTORY_COUNTIES.map((c) => c.name).sort()).toEqual([...NV_COUNTIES].sort());
  });

  it("publishes only counties with dedicated remote pages", () => {
    const published = getPublicDirectoryCounties();
    const pending = getPendingDirectoryCounties();
    expect(published.length + pending.length).toBe(17);
    expect(published.every((c) => c.hasRemoteLink)).toBe(true);
    expect(published.map((c) => c.slug).sort()).toEqual(["clark", "washoe"]);
    expect(pending.map((c) => c.slug)).toEqual(
      expect.arrayContaining(["carson-city", "elko", "white-pine"])
    );
  });

  it("has courthouses for every county and no California department data", () => {
    for (const county of DIRECTORY_COUNTIES) {
      expect(listCourthousesForCounty(county.slug).length, county.slug).toBeGreaterThan(0);
    }
    expect(listDepartmentParams()).toEqual([]);
  });
});
