/**
 * U.S. Bankruptcy Court for the District of Nevada hearing locations.
 *
 * Addresses verified Dec 2026 against the Nevada Judicial Directory.
 * Counties follow the district court's unofficial divisions (LR IA 1-6).
 */

import {
  NVD_NORTHERN_COUNTIES,
  NVD_SOUTHERN_COUNTIES,
  type FederalDistrictCode,
} from "@/lib/federal-courthouses";

export interface BankruptcyCourthouse {
  name: string;
  address: string;
  /** County the building sits in. */
  county: string;
  district: FederalDistrictCode;
  districtName: string;
  /** Counties assigned to this location (for filtering). */
  counties: readonly string[];
  /** Short notice shown when this location is selected. */
  note?: string;
}

const NVB = {
  district: "NVD",
  districtName: "District of Nevada",
} as const;

export const BANKRUPTCY_COURTHOUSES: readonly BankruptcyCourthouse[] = [
  {
    ...NVB,
    name: "U.S. Bankruptcy Court – Las Vegas (Foley Federal Building)",
    address: "300 Las Vegas Blvd. South, Las Vegas, NV 89101",
    county: "Clark",
    counties: NVD_SOUTHERN_COUNTIES,
  },
  {
    ...NVB,
    name: "U.S. Bankruptcy Court – Reno (C. Clifton Young Federal Building)",
    address: "300 Booth St., Reno, NV 89509",
    county: "Washoe",
    counties: NVD_NORTHERN_COUNTIES,
  },
];

/** Locations covering `county`; all locations if unknown. */
export function bankruptcyCourthousesForCounty(county: string): BankruptcyCourthouse[] {
  const matched = BANKRUPTCY_COURTHOUSES.filter((c) => c.counties.includes(county));
  return matched.length > 0 ? [...matched] : [...BANKRUPTCY_COURTHOUSES];
}
