/**
 * Nevada state courts by county — district courts (general jurisdiction),
 * justice courts, municipal courts, and the appellate courts.
 *
 * Sources (verified Dec 2026): Nevada Judicial Directory (rev. Mar 2026),
 * nvcourts.gov court pages, clarkcountycourts.us, washoecourts.com, and
 * county court websites. Where a court publishes only a P.O. box, the
 * physical courthouse address from the county is used.
 */

export interface Courthouse {
  county: string;
  name: string;
  address: string;
}

export const COURTHOUSES: readonly Courthouse[] = [
  { county: 'Carson City', name: 'First Judicial District Court (Carson City)', address: '885 E. Musser St., Ste. 3031, Carson City, NV 89701' },
  { county: 'Carson City', name: 'Carson City Justice / Municipal Court', address: '885 E. Musser St., Ste. 2007, Carson City, NV 89701' },
  { county: 'Carson City', name: 'Nevada Supreme Court / Court of Appeals (Carson City)', address: '201 S. Carson St., Carson City, NV 89701' },
  { county: 'Churchill', name: 'Tenth Judicial District Court', address: '73 N. Maine St., Ste. B, Fallon, NV 89406' },
  { county: 'Churchill', name: 'New River Township Justice Court', address: '71 N. Maine St., Fallon, NV 89406' },
  { county: 'Clark', name: 'Eighth Judicial District Court – Regional Justice Center', address: '200 Lewis Ave., Las Vegas, NV 89155' },
  { county: 'Clark', name: 'Eighth Judicial District Court – Family Division (Family Courts and Services Center)', address: '601 N. Pecos Rd., Las Vegas, NV 89155' },
  { county: 'Clark', name: 'Las Vegas Justice Court (Regional Justice Center)', address: '200 Lewis Ave., Las Vegas, NV 89101' },
  { county: 'Clark', name: 'Las Vegas Municipal Court', address: '100 E. Clark Ave., Las Vegas, NV 89101' },
  { county: 'Clark', name: 'Henderson Justice Court', address: '243 Water St., Henderson, NV 89015' },
  { county: 'Clark', name: 'Henderson Municipal Court', address: '243 Water St., Henderson, NV 89015' },
  { county: 'Clark', name: 'North Las Vegas Justice Court', address: '2428 N. Martin Luther King Blvd., North Las Vegas, NV 89032' },
  { county: 'Clark', name: 'North Las Vegas Municipal Court', address: '2332 Las Vegas Blvd. North, Ste. 100, North Las Vegas, NV 89030' },
  { county: 'Clark', name: 'Boulder City Justice / Municipal Court', address: '501 Avenue G, Boulder City, NV 89005' },
  { county: 'Clark', name: 'Laughlin Justice Court', address: '101 Civic Way, Ste. 2, Laughlin, NV 89029' },
  { county: 'Clark', name: 'Mesquite Justice Court', address: '500 Hillside Dr., Mesquite, NV 89027' },
  { county: 'Clark', name: 'Nevada Supreme Court / Court of Appeals (Las Vegas – Hardesty Courthouse)', address: '408 E. Clark Ave., Las Vegas, NV 89101' },
  { county: 'Douglas', name: 'Ninth Judicial District Court', address: '1038 Buckeye Rd., Minden, NV 89423' },
  { county: 'Douglas', name: 'East Fork Justice Court', address: '1038 Buckeye Rd., Minden, NV 89423' },
  { county: 'Douglas', name: 'Tahoe Justice Court', address: '175 Hwy. 50, Stateline, NV 89449' },
  { county: 'Elko', name: 'Fourth Judicial District Court', address: '571 Idaho St., Elko, NV 89801' },
  { county: 'Elko', name: 'Elko Justice Court', address: '571 Idaho St., Elko, NV 89801' },
  { county: 'Esmeralda', name: 'Esmeralda County Courthouse (Fifth Judicial District / Esmeralda Justice Court)', address: '403 Crook St., Goldfield, NV 89013' },
  { county: 'Eureka', name: 'Eureka County Courthouse (Seventh Judicial District / Eureka Justice Court)', address: '10 S. Main St., Eureka, NV 89316' },
  { county: 'Humboldt', name: 'Sixth Judicial District Court', address: '50 W. Fifth St., Winnemucca, NV 89445' },
  { county: 'Lander', name: 'Eleventh Judicial District Court (Battle Mountain)', address: '50 NV-305, Battle Mountain, NV 89820' },
  { county: 'Lincoln', name: 'Lincoln County Courthouse (Seventh Judicial District)', address: '181 N. Main St., Ste. 201, Pioche, NV 89043' },
  { county: 'Lyon', name: 'Third Judicial District Court', address: '911 Harvey Way, 2nd Floor, Yerington, NV 89447' },
  { county: 'Lyon', name: 'Canal Justice Court (Fernley)', address: '565 E. Main St., Fernley, NV 89408' },
  { county: 'Lyon', name: 'Dayton Justice Court', address: '235 Main St., Dayton, NV 89403' },
  { county: 'Mineral', name: 'Mineral County Courthouse (Eleventh Judicial District / Hawthorne Justice Court)', address: '105 S. A St., Hawthorne, NV 89415' },
  { county: 'Nye', name: 'Fifth Judicial District Court (Pahrump)', address: '1520 E. Basin Ave., Ste. 105, Pahrump, NV 89060' },
  { county: 'Nye', name: 'Pahrump Justice Court', address: '1520 E. Basin Ave., Ste. 104, Pahrump, NV 89060' },
  { county: 'Nye', name: 'Nye County Courthouse (Tonopah)', address: '101 Radar Rd., Tonopah, NV 89049' },
  { county: 'Pershing', name: 'Pershing County Courthouse (Eleventh Judicial District / Lake Township Justice Court)', address: '400 Main St., Lovelock, NV 89419' },
  { county: 'Storey', name: 'Storey County Courthouse (First Judicial District / Virginia City Justice Court)', address: '26 S. B St., Virginia City, NV 89440' },
  { county: 'Washoe', name: 'Second Judicial District Court', address: '75 Court St., Reno, NV 89501' },
  { county: 'Washoe', name: 'Second Judicial District Court – Family Division', address: '1 S. Sierra St., Reno, NV 89501' },
  { county: 'Washoe', name: 'Reno Justice Court', address: '1 S. Sierra St., Reno, NV 89501' },
  { county: 'Washoe', name: 'Reno Municipal Court', address: '1 S. Sierra St., Reno, NV 89501' },
  { county: 'Washoe', name: 'Sparks Justice Court', address: '1675 E. Prater Way, Ste. 107, Sparks, NV 89434' },
  { county: 'Washoe', name: 'Sparks Municipal Court', address: '1450 C St., Sparks, NV 89431' },
  { county: 'Washoe', name: 'Incline Village Justice Court', address: '855 Alder Ave., Incline Village, NV 89451' },
  { county: 'White Pine', name: 'Seventh Judicial District Court (Ely)', address: '1786 Great Basin Blvd., Ste. 3, Ely, NV 89301' },
  { county: 'White Pine', name: 'Ely Justice Court', address: '1786 Great Basin Blvd., Ste. 6, Ely, NV 89301' },
] as const;

export function courthousesForCounty(county: string): Courthouse[] {
  return COURTHOUSES.filter((c) => c.county === county);
}

export function findCourthouse(county: string, name: string): Courthouse | undefined {
  return COURTHOUSES.find((c) => c.county === county && c.name === name);
}
