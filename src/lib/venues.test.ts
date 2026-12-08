import { describe, expect, it } from "vitest";
import { BANKRUPTCY_COURTHOUSES } from "@/lib/bankruptcy-courthouses";
import { NV_COUNTIES } from "@/lib/constants";
import { COURTHOUSES } from "@/lib/courthouses";
import { FEDERAL_COURTHOUSES } from "@/lib/federal-courthouses";
import { WC_HEARING_OFFICES } from "@/lib/wc-hearing-offices";
import {
  findVenue,
  getVenueMode,
  MAX_ADDRESS_LENGTH,
  MAX_COURT_NAME_LENGTH,
  OTHER_VENUE_VALUE,
  resolveVenue,
  venueGroupsFor,
} from "@/lib/venues";

const LV_BANKRUPTCY = "U.S. Bankruptcy Court – Las Vegas (Foley Federal Building)";
const RENO_BANKRUPTCY = "U.S. Bankruptcy Court – Reno (C. Clifton Young Federal Building)";
const RJC = "Eighth Judicial District Court – Regional Justice Center";

describe("getVenueMode", () => {
  it("maps case types to venue lists", () => {
    expect(getVenueMode("Bankruptcy", "Status check")).toBe("bankruptcy");
    expect(getVenueMode("Federal", "Status check")).toBe("federal");
    expect(getVenueMode("Civil Case", "Status check")).toBe("state");
    expect(getVenueMode("Workers' Compensation", "Status check")).toBe("workers_comp");
    expect(getVenueMode("Civil Case", "Workers' comp Appeals Officer hearing")).toBe(
      "workers_comp"
    );
  });
});

describe("venueGroupsFor", () => {
  it("shows the Las Vegas bankruptcy court (not state courts) for Bankruptcy in Clark", () => {
    const groups = venueGroupsFor("bankruptcy", "Clark");
    expect(groups[0].label).toBe("U.S. Bankruptcy Courts");
    expect(findVenue(groups, LV_BANKRUPTCY)?.address).toBe(
      "300 Las Vegas Blvd. South, Las Vegas, NV 89101"
    );
    expect(findVenue(groups, RENO_BANKRUPTCY)).toBeUndefined();
    expect(findVenue(groups, RJC)).toBeUndefined();
  });

  it("routes northern counties to Reno federal courts", () => {
    const groups = venueGroupsFor("federal", "Washoe");
    expect(groups.map((g) => g.label)).toEqual(["U.S. District Courts", "U.S. Bankruptcy Courts"]);
    expect(findVenue(groups, "Bruce R. Thompson U.S. Courthouse (Reno)")).toBeDefined();
    expect(findVenue(groups, RENO_BANKRUPTCY)).toBeDefined();
    expect(findVenue(groups, "Lloyd D. George U.S. Courthouse (Las Vegas)")).toBeUndefined();
  });

  it("sends workers' comp to the Hearings Division, not a court", () => {
    const south = venueGroupsFor("workers_comp", "Clark")[0];
    expect(south.options.every((o) => o.address.includes("Las Vegas"))).toBe(true);
    const north = venueGroupsFor("workers_comp", "Elko")[0];
    expect(north.options.every((o) => o.address.includes("Carson City"))).toBe(true);
  });

  it("labels Carson City without calling it a county", () => {
    expect(venueGroupsFor("state", "Carson City")[0].label).toBe("Carson City courts");
    expect(venueGroupsFor("state", "Clark")[0].label).toBe("Clark County courts");
  });

  it("offers state, federal, bankruptcy and workers' comp venues in every county", () => {
    for (const county of NV_COUNTIES) {
      for (const mode of ["state", "federal", "bankruptcy", "workers_comp"] as const) {
        expect(venueGroupsFor(mode, county)[0].options.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("venue data", () => {
  it("has unique names within Firestore length limits and Nevada addresses", () => {
    const all = [
      ...COURTHOUSES,
      ...FEDERAL_COURTHOUSES,
      ...BANKRUPTCY_COURTHOUSES,
      ...WC_HEARING_OFFICES,
    ];
    const keys = COURTHOUSES.map((c) => `${c.county}/${c.name}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const c of all) {
      expect(c.name.length).toBeLessThanOrEqual(MAX_COURT_NAME_LENGTH);
      expect(c.address.length).toBeLessThanOrEqual(MAX_ADDRESS_LENGTH);
      expect(c.address).toMatch(/, NV 89\d{3}$/);
      expect(NV_COUNTIES as readonly string[]).toContain(c.county);
    }
  });
});

describe("resolveVenue", () => {
  const custom = { court: "  Tribal Court  ", address: " 1 Main St " };

  it("keeps a listed selection that is still offered after the case type changes", () => {
    const federal = venueGroupsFor("federal", "Clark");
    const bankruptcy = venueGroupsFor("bankruptcy", "Clark");
    expect(resolveVenue(federal, LV_BANKRUPTCY, custom).court).toBe(LV_BANKRUPTCY);
    expect(resolveVenue(bankruptcy, LV_BANKRUPTCY, custom).court).toBe(LV_BANKRUPTCY);
  });

  it("clears a selection that is no longer offered", () => {
    const state = venueGroupsFor("state", "Clark");
    expect(resolveVenue(state, LV_BANKRUPTCY, custom)).toEqual({
      court: "",
      address: "",
      isOther: false,
    });
  });

  it("uses typed court and address for Other / not listed in any mode", () => {
    const state = venueGroupsFor("state", "Clark");
    expect(resolveVenue(state, OTHER_VENUE_VALUE, custom)).toEqual({
      court: "Tribal Court",
      address: "1 Main St",
      isOther: true,
    });
  });
});
