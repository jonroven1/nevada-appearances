/**
 * Nevada workers' compensation hearing venues. Nevada has no WCAB: contested
 * claims go to a Hearing Officer, then an Appeals Officer, both in the
 * Department of Administration, Hearings Division (NRS 616C.315–616C.370),
 * with judicial review in district court.
 *
 * Addresses verified Dec 2026 at hearings.nv.gov/contact-us. The division
 * lists no Reno office; northern matters are heard in Carson City.
 */

export interface WcHearingOffice {
  name: string;
  address: string;
  phone: string;
  /** County the office sits in — default when selecting. */
  county: string;
  /** Counties whose claims are usually heard here. */
  counties: readonly string[];
}

const SOUTHERN = ["Clark", "Esmeralda", "Lincoln", "Nye"] as const;
const NORTHERN = [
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

export const WC_HEARING_OFFICES: readonly WcHearingOffice[] = [
  {
    name: "Hearings Division – Las Vegas Hearing Officers",
    address: "2200 S. Rancho Dr., Ste. 150, Las Vegas, NV 89102",
    phone: "(702) 486-2525",
    county: "Clark",
    counties: SOUTHERN,
  },
  {
    name: "Hearings Division – Las Vegas Appeals Officers",
    address: "2200 S. Rancho Dr., Ste. 220, Las Vegas, NV 89102",
    phone: "(702) 486-2527",
    county: "Clark",
    counties: SOUTHERN,
  },
  {
    name: "Hearings Division – Carson City Hearing Officers",
    address: "1050 E. William St., Ste. 400, Carson City, NV 89701",
    phone: "(775) 687-8440",
    county: "Carson City",
    counties: NORTHERN,
  },
  {
    name: "Hearings Division – Carson City Appeals Officers",
    address: "1050 E. William St., Ste. 450, Carson City, NV 89701",
    phone: "(775) 687-8420",
    county: "Carson City",
    counties: NORTHERN,
  },
] as const;

export function wcHearingOfficesForCounty(county: string): WcHearingOffice[] {
  const matched = WC_HEARING_OFFICES.filter((o) => o.counties.includes(county));
  return matched.length > 0 ? [...matched] : [...WC_HEARING_OFFICES];
}

export function findWcHearingOffice(name: string): WcHearingOffice | undefined {
  return WC_HEARING_OFFICES.find((o) => o.name === name);
}
