import { formatCountyName } from "@/lib/constants";

export interface CountyCourthouse {
  name: string;
  address: string;
  notes?: string;
  /** Slug under /courthouse/[slug] when a recruitment page exists. */
  courthouseSeoSlug?: string;
}

export interface CountySeoPage {
  slug: string;
  /** Display name used in titles, e.g. "Clark County" or "Carson City" */
  name: string;
  /** Matches NV_COUNTIES / pricing multipliers */
  countyKey: string;
  title: string;
  description: string;
  intro: string;
  courthouses: CountyCourthouse[];
  hearingTypes: string[];
  pricingNote: string;
  /** Typical recommended range for routine / law & motion (display only) */
  pricingRange: string;
  leadTime: string;
  localCoverage: string[];
  faqs: { question: string; answer: string }[];
  /** Neighboring county pages to cross-link. */
  nearbyCountySlugs?: string[];
  /** Adds a "for attorneys" section; only for counties we are actively recruiting in. */
  attorneyRecruitment?: {
    /** Must describe real, current demand — no invented counts. */
    demand: string;
    remoteVsInPerson: string;
  };
}

/**
 * Nevada counties for location SEO. Courthouse names and addresses match
 * `src/lib/courthouses.ts` (verified Dec 2026). Pricing and lead-time copy is
 * guidance, not a promise — keep it hedged until there is real order history.
 */
export const COUNTY_SEO_PAGES: CountySeoPage[] = [
  {
    slug: "clark-county",
    name: "Clark County",
    countyKey: "Clark",
    title: "Hire a Las Vegas Appearance Attorney | Clark County | Pay Only When Matched",
    description:
      "Hire an appearance attorney in Las Vegas and Clark County — Regional Justice Center, Family Court, justice and municipal courts. Your card is charged only when an attorney accepts.",
    intro:
      "Clark County is home to most of Nevada's caseload. Nevada Appearances matches hiring firms with local appearance counsel for the Eighth Judicial District Court at the Regional Justice Center, the Family Division on Pecos Road, and the Las Vegas, Henderson, and North Las Vegas justice and municipal courts — plus deposition coverage across the valley.",
    courthouses: [
      {
        name: "Eighth Judicial District Court – Regional Justice Center",
        address: "200 Lewis Ave., Las Vegas, NV 89155",
        notes: "Civil, criminal, business court, and the Discovery Commissioner",
        courthouseSeoSlug: "regional-justice-center",
      },
      {
        name: "Eighth Judicial District Court – Family Division",
        address: "601 N. Pecos Rd., Las Vegas, NV 89155",
        notes: "Divorce, custody, guardianship, juvenile",
        courthouseSeoSlug: "clark-county-family-court",
      },
      {
        name: "Las Vegas Justice Court",
        address: "200 Lewis Ave., Las Vegas, NV 89101",
        notes: "Civil up to the justice court limit, small claims, evictions, misdemeanors, preliminary hearings",
      },
      {
        name: "Las Vegas Municipal Court",
        address: "100 E. Clark Ave., Las Vegas, NV 89101",
      },
      {
        name: "Henderson Justice and Municipal Courts",
        address: "243 Water St., Henderson, NV 89015",
        courthouseSeoSlug: "henderson-justice-court",
      },
      {
        name: "North Las Vegas Justice Court",
        address: "2428 N. Martin Luther King Blvd., North Las Vegas, NV 89032",
        courthouseSeoSlug: "north-las-vegas-justice-court",
      },
    ],
    hearingTypes: [
      "Status checks & calendar calls",
      "Law & motion / motions to dismiss / summary judgment",
      "Discovery Commissioner hearings",
      "Emergency motions & orders shortening time",
      "Summary eviction hearings",
      "Family motion hearings",
      "Depositions (in-person and remote)",
    ],
    pricingNote:
      "Las Vegas pricing runs slightly above the rest of the state because of courthouse volume, parking, and security lines at the Regional Justice Center.",
    pricingRange: "Routine from ~$150–200 · Law & motion from ~$200–260 · Depositions hourly",
    leadTime:
      "Routine appearances: 48–72 hours preferred. Same-day and next-morning coverage is possible with a higher offer.",
    localCoverage: [
      "Downtown Las Vegas, Henderson, North Las Vegas, Summerlin, and Boulder City",
      "Regional Justice Center and Family Courts and Services Center",
      "Outlying justice courts (Laughlin, Mesquite, Boulder City) when the posting says so",
      "Many departments allow Zoom appearances under Supreme Court Rules Part IX-B — check the department guideline",
    ],
    faqs: [
      {
        question: "Can I get a same-day appearance attorney in Las Vegas?",
        answer:
          "Often, yes. Post with a short deadline and a competitive offer, and attorneys who cover Clark County are notified immediately. Same-day coverage is never guaranteed.",
      },
      {
        question: "Do Eighth Judicial District Court departments allow remote appearances?",
        answer:
          "Many do, by Zoom, under Nevada Supreme Court Rules Part IX-B and each department's guidelines. Some require a filed request or notice first. Tell us in the posting whether the appearance is remote or in person.",
      },
    ],
    nearbyCountySlugs: ["nye-county"],
  },
  {
    slug: "washoe-county",
    name: "Washoe County",
    countyKey: "Washoe",
    title: "Hire a Reno Appearance Attorney | Washoe County | Pay Only When Matched",
    description:
      "Hire an appearance attorney in Reno, Sparks, and Washoe County — Second Judicial District Court, Family Division, and justice and municipal courts. Charged only when an attorney accepts.",
    intro:
      "Washoe County is Northern Nevada's main venue. Las Vegas and out-of-state firms use Nevada Appearances for coverage at the Second Judicial District Court on Court Street, the Family Division at 1 South Sierra Street, and the Reno, Sparks, and Incline Village justice courts.",
    courthouses: [
      {
        name: "Second Judicial District Court",
        address: "75 Court St., Reno, NV 89501",
        notes: "General jurisdiction: civil, criminal, probate, business court",
        courthouseSeoSlug: "second-judicial-district-court",
      },
      {
        name: "Second Judicial District Court – Family Division",
        address: "1 S. Sierra St., Reno, NV 89501",
      },
      {
        name: "Reno Justice Court",
        address: "1 S. Sierra St., Reno, NV 89501",
        courthouseSeoSlug: "reno-justice-court",
      },
      {
        name: "Reno Municipal Court",
        address: "1 S. Sierra St., Reno, NV 89501",
      },
      {
        name: "Sparks Justice Court",
        address: "1675 E. Prater Way, Ste. 107, Sparks, NV 89434",
        courthouseSeoSlug: "sparks-justice-court",
      },
      {
        name: "Incline Village Justice Court",
        address: "855 Alder Ave., Incline Village, NV 89451",
      },
    ],
    hearingTypes: [
      "Status hearings & pretrial conferences",
      "Law & motion",
      "Summary eviction hearings",
      "Family motion hearings",
      "Probate and guardianship hearings",
      "Depositions in Reno and Sparks",
    ],
    pricingNote:
      "Reno pricing is close to the statewide midpoint. Lake Tahoe-area courts may need a higher offer for travel.",
    pricingRange: "Routine from ~$150–190 · Law & motion from ~$190–250",
    leadTime:
      "48 hours preferred. Next-day Reno coverage is often workable; Incline Village needs more notice.",
    localCoverage: [
      "Downtown Reno courthouses on Court Street and South Sierra Street",
      "Sparks Justice and Municipal Courts",
      "The court posts Zoom links for many hearings on its Online Hearings page",
    ],
    faqs: [
      {
        question: "Can a Las Vegas firm hire Reno appearance counsel?",
        answer:
          "Yes. It is a common reason firms post — a local attorney covers the Reno hearing instead of a flight north for a short calendar.",
      },
      {
        question: "Does the Second Judicial District Court hold hearings on Zoom?",
        answer:
          "Many hearings are on Zoom. The court lists them, with join links, on its Online Hearings page at washoecourts.com. Follow the department's order for whether you must appear in person.",
      },
    ],
    nearbyCountySlugs: ["carson-city", "lyon-county", "douglas-county"],
  },
  {
    slug: "carson-city",
    name: "Carson City",
    countyKey: "Carson City",
    title: "Carson City Appearance Attorneys | First Judicial District Court Coverage",
    description:
      "Appearance attorneys for the First Judicial District Court and Carson City Justice/Municipal Court at 885 E. Musser St. Pay only when an attorney accepts.",
    intro:
      "Carson City is Nevada's capital and a consolidated municipality, not a county. The First Judicial District Court and the Carson City Justice / Municipal Court share the courthouse on East Musser Street, and the Nevada Supreme Court is nearby on South Carson Street.",
    courthouses: [
      {
        name: "First Judicial District Court",
        address: "885 E. Musser St., Ste. 3031, Carson City, NV 89701",
        courthouseSeoSlug: "first-judicial-district-court",
      },
      {
        name: "Carson City Justice / Municipal Court",
        address: "885 E. Musser St., Ste. 2007, Carson City, NV 89701",
      },
      {
        name: "Nevada Supreme Court / Court of Appeals",
        address: "201 S. Carson St., Carson City, NV 89701",
      },
    ],
    hearingTypes: [
      "Civil and criminal calendars",
      "Petitions for judicial review (including state agency matters)",
      "Family and probate hearings",
      "Workers' comp hearings at the Hearings Division (1050 E. William St.)",
    ],
    pricingNote: "Pricing near the statewide midpoint; Reno attorneys often cover Carson City.",
    pricingRange: "Routine from ~$150–185 · Law & motion from ~$185–240",
    leadTime: "48 hours preferred; next-day coverage is often workable from Reno or Carson Valley.",
    localCoverage: [
      "First Judicial District Court and Carson City Justice / Municipal Court",
      "Nevada Hearings Division (Carson City) for Northern Nevada workers' comp",
      "Storey County (Virginia City) when the posting says so",
    ],
    faqs: [
      {
        question: "Is Carson City a county?",
        answer:
          "No. Carson City is a consolidated municipality that functions as its own county-level government. With Storey County it makes up Nevada's First Judicial District.",
      },
    ],
    nearbyCountySlugs: ["washoe-county", "douglas-county", "lyon-county"],
  },
  {
    slug: "douglas-county",
    name: "Douglas County",
    countyKey: "Douglas",
    title: "Douglas County Appearance Attorneys | Minden & Lake Tahoe Courts",
    description:
      "Appearance attorneys for the Ninth Judicial District Court and East Fork Justice Court in Minden, and Tahoe Justice Court in Stateline. Pay only when matched.",
    intro:
      "Douglas County's Ninth Judicial District Court and East Fork Justice Court share the Judicial and Law Enforcement Building on Buckeye Road in Minden. The Tahoe Justice Court in Stateline handles the Lake Tahoe side of the county.",
    courthouses: [
      {
        name: "Ninth Judicial District Court",
        address: "1038 Buckeye Rd., Minden, NV 89423",
      },
      {
        name: "East Fork Justice Court",
        address: "1038 Buckeye Rd., Minden, NV 89423",
      },
      {
        name: "Tahoe Justice Court",
        address: "175 Hwy. 50, Stateline, NV 89449",
      },
    ],
    hearingTypes: [
      "Civil and family calendars",
      "Justice court civil, small claims, and evictions",
      "Misdemeanor and traffic matters at Tahoe Justice Court",
    ],
    pricingNote: "Carson Valley pricing near the midpoint; Stateline may need extra for travel.",
    pricingRange: "Routine from ~$150–185",
    leadTime: "48–72 hours preferred.",
    localCoverage: [
      "Minden and Gardnerville",
      "Stateline / South Lake Tahoe (Nevada side)",
      "Often covered by Carson City and Reno attorneys",
    ],
    faqs: [
      {
        question: "Which court handles Lake Tahoe cases in Douglas County?",
        answer:
          "The Tahoe Justice Court in Stateline handles justice court matters on the Lake Tahoe side. District court matters are heard in Minden.",
      },
    ],
    nearbyCountySlugs: ["carson-city", "lyon-county", "washoe-county"],
  },
  {
    slug: "lyon-county",
    name: "Lyon County",
    countyKey: "Lyon",
    title: "Lyon County Appearance Attorneys | Yerington, Fernley & Dayton",
    description:
      "Appearance attorneys for the Third Judicial District Court in Yerington and the Canal (Fernley) and Dayton justice courts. Pay only when an attorney accepts.",
    intro:
      "Lyon County's Third Judicial District Court sits in Yerington. Justice courts in Fernley (Canal Township) and Dayton handle much of the county's day-to-day civil and misdemeanor calendar.",
    courthouses: [
      {
        name: "Third Judicial District Court",
        address: "911 Harvey Way, 2nd Floor, Yerington, NV 89447",
      },
      {
        name: "Canal Justice Court (Fernley)",
        address: "565 E. Main St., Fernley, NV 89408",
      },
      {
        name: "Dayton Justice Court",
        address: "235 Main St., Dayton, NV 89403",
      },
    ],
    hearingTypes: [
      "District court civil and family calendars",
      "Justice court evictions and small claims",
      "Misdemeanor and preliminary hearings",
    ],
    pricingNote: "Rural travel time can push offers above the base rate, especially for Yerington.",
    pricingRange: "Routine from ~$150–200 depending on travel",
    leadTime: "72 hours preferred for Yerington; Fernley and Dayton are easier from Reno and Carson City.",
    localCoverage: [
      "Fernley (I-80 corridor east of Reno)",
      "Dayton (near Carson City)",
      "Yerington (district court)",
    ],
    faqs: [
      {
        question: "Where is the Lyon County district court?",
        answer:
          "The Third Judicial District Court is at 911 Harvey Way, 2nd Floor, Yerington, NV 89447.",
      },
    ],
    nearbyCountySlugs: ["carson-city", "washoe-county", "churchill-county"],
  },
  {
    slug: "elko-county",
    name: "Elko County",
    countyKey: "Elko",
    title: "Elko County Appearance Attorneys | Fourth Judicial District Court",
    description:
      "Appearance attorneys for the Fourth Judicial District Court and Elko Justice Court at 571 Idaho St., Elko. Out-of-town firms pay only when an attorney accepts.",
    intro:
      "Elko County is a long drive from both Reno and Las Vegas. Out-of-town firms post Fourth Judicial District Court and Elko Justice Court appearances rather than travel for a short calendar.",
    courthouses: [
      {
        name: "Fourth Judicial District Court",
        address: "571 Idaho St., Elko, NV 89801",
      },
      {
        name: "Elko Justice Court",
        address: "571 Idaho St., Elko, NV 89801",
      },
    ],
    hearingTypes: [
      "District court civil and criminal calendars",
      "Family and probate hearings",
      "Justice court civil and misdemeanor matters",
    ],
    pricingNote: "Fewer local attorneys — post early and consider a better offer.",
    pricingRange: "Routine from ~$150–200",
    leadTime: "Post 3–5 days ahead when you can; short-notice coverage is harder here.",
    localCoverage: [
      "Elko courthouse on Idaho Street",
      "Carlin, Wells, and West Wendover justice courts when the posting says so",
    ],
    faqs: [
      {
        question: "Can I find appearance counsel for Elko on short notice?",
        answer:
          "Sometimes, but fewer attorneys cover Elko. Post as early as you can and consider whether the court allows a remote appearance.",
      },
    ],
  },
  {
    slug: "nye-county",
    name: "Nye County",
    countyKey: "Nye",
    title: "Nye County Appearance Attorneys | Pahrump & Tonopah Courts",
    description:
      "Appearance attorneys for the Fifth Judicial District Court and Pahrump Justice Court in Pahrump, and the Nye County Courthouse in Tonopah. Pay only when matched.",
    intro:
      "Nye County's busiest courts are in Pahrump, about an hour from Las Vegas. The Fifth Judicial District Court also sits in Tonopah, the county seat.",
    courthouses: [
      {
        name: "Fifth Judicial District Court (Pahrump)",
        address: "1520 E. Basin Ave., Ste. 105, Pahrump, NV 89060",
      },
      {
        name: "Pahrump Justice Court",
        address: "1520 E. Basin Ave., Ste. 104, Pahrump, NV 89060",
      },
      {
        name: "Nye County Courthouse (Tonopah)",
        address: "101 Radar Rd., Tonopah, NV 89049",
      },
    ],
    hearingTypes: [
      "District court civil, family, and criminal calendars",
      "Justice court evictions, small claims, and misdemeanors",
    ],
    pricingNote: "Las Vegas attorneys commonly cover Pahrump; Tonopah needs a travel-adjusted offer.",
    pricingRange: "Routine from ~$150–200 (Pahrump) · Tonopah higher for travel",
    leadTime: "48–72 hours preferred for Pahrump; more for Tonopah.",
    localCoverage: [
      "Pahrump courts on East Basin Avenue",
      "Tonopah (county seat) when the posting says so",
      "Beatty Justice Court on request",
    ],
    faqs: [
      {
        question: "Do Las Vegas attorneys cover Pahrump?",
        answer:
          "Yes — Pahrump is a common add-on county for Clark County appearance attorneys.",
      },
    ],
    nearbyCountySlugs: ["clark-county"],
  },
  {
    slug: "churchill-county",
    name: "Churchill County",
    countyKey: "Churchill",
    title: "Churchill County Appearance Attorneys | Fallon Courts",
    description:
      "Appearance attorneys for the Tenth Judicial District Court and New River Township Justice Court in Fallon. Pay only when an attorney accepts.",
    intro:
      "Churchill County's Tenth Judicial District Court and New River Township Justice Court sit side by side on North Maine Street in Fallon, about an hour east of Reno.",
    courthouses: [
      {
        name: "Tenth Judicial District Court",
        address: "73 N. Maine St., Ste. B, Fallon, NV 89406",
      },
      {
        name: "New River Township Justice Court",
        address: "71 N. Maine St., Fallon, NV 89406",
      },
    ],
    hearingTypes: [
      "District court civil, family, and criminal calendars",
      "Justice court civil, evictions, and misdemeanors",
    ],
    pricingNote: "Travel from Reno or Carson City usually factors into the offer.",
    pricingRange: "Routine from ~$150–200",
    leadTime: "72 hours preferred.",
    localCoverage: ["Fallon courthouse on North Maine Street", "Often covered by Reno-area attorneys"],
    faqs: [
      {
        question: "Where are the Churchill County courts?",
        answer:
          "The Tenth Judicial District Court is at 73 N. Maine St., Ste. B, and the New River Township Justice Court is at 71 N. Maine St., both in Fallon.",
      },
    ],
    nearbyCountySlugs: ["lyon-county", "washoe-county"],
  },
];

/** "Clark County" stays as is; Carson City is not a county. */
export function countyDisplayName(county: Pick<CountySeoPage, "name">): string {
  return formatCountyName(county.name);
}

export function getCountyBySlug(slug: string): CountySeoPage | undefined {
  return COUNTY_SEO_PAGES.find((c) => c.slug === slug);
}

/** County page for a stored county key (e.g. "Clark"). */
export function getCountyByKey(countyKey: string): CountySeoPage | undefined {
  return COUNTY_SEO_PAGES.find((c) => c.countyKey === countyKey);
}

export function getAllCountySlugs(): string[] {
  return COUNTY_SEO_PAGES.map((c) => c.slug);
}
