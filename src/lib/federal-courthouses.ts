/**
 * U.S. District Court for the District of Nevada.
 *
 * Nevada is a single federal district with two unofficial divisions
 * (D. Nev. LR IA 1-6). Addresses verified Dec 2026 against the Nevada
 * Judicial Directory and the court's Local Rules.
 */

export type FederalDistrictCode = "NVD";

export interface FederalCourthouse {
  name: string;
  address: string;
  /** County of the courthouse city — default when selecting. */
  county: string;
  district: FederalDistrictCode;
  districtName: string;
  /** Counties assigned to this courthouse's unofficial division. */
  counties: readonly string[];
}

/** Unofficial Southern Division (Las Vegas). */
export const NVD_SOUTHERN_COUNTIES = ["Clark", "Esmeralda", "Lincoln", "Nye"] as const;

/** Unofficial Northern Division (Reno). */
export const NVD_NORTHERN_COUNTIES = [
  "Carson City",
  "Churchill",
  "Douglas",
  "Elko",
  "Eureka",
  "Humboldt",
  "Lander",
  "Lyon",
  "Mineral",
  "Pershing",
  "Storey",
  "Washoe",
  "White Pine",
] as const;

const NVD = {
  district: "NVD",
  districtName: "District of Nevada",
} as const;

export const FEDERAL_COURTHOUSES: readonly FederalCourthouse[] = [
  {
    ...NVD,
    name: "Lloyd D. George U.S. Courthouse (Las Vegas)",
    address: "333 Las Vegas Blvd. South, Las Vegas, NV 89101",
    county: "Clark",
    counties: NVD_SOUTHERN_COUNTIES,
  },
  {
    ...NVD,
    name: "Bruce R. Thompson U.S. Courthouse (Reno)",
    address: "400 S. Virginia St., Reno, NV 89501",
    county: "Washoe",
    counties: NVD_NORTHERN_COUNTIES,
  },
] as const;

export function federalCourthousesForCounty(county: string): FederalCourthouse[] {
  const matched = FEDERAL_COURTHOUSES.filter((c) => c.counties.includes(county));
  return matched.length > 0 ? [...matched] : [...FEDERAL_COURTHOUSES];
}

export function findFederalCourthouse(name: string): FederalCourthouse | undefined {
  return FEDERAL_COURTHOUSES.find((c) => c.name === name);
}
