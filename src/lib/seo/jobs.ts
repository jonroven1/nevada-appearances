export interface JobMarket {
  slug: string;
  /** Display name used in body copy, e.g. "Las Vegas and Clark County" */
  name: string;
  /** Short label for links/titles, e.g. "Las Vegas" */
  label: string;
  title: string;
  heading: string;
  description: string;
  intro: string;
  /** Courthouses / venues where assignments commonly come up */
  venues: string[];
  /** Why an attorney would want assignments here */
  whyHere: string[];
  keywords: string[];
  /** County SEO pages this market recruits for; the first is the primary hire page. */
  countySlugs: string[];
  /** County keys (as stored on appearance_requests) for the live open-jobs board. */
  countyKeys: string[];
  /** Market-specific FAQs shown before the shared attorney FAQs. */
  faqs?: { question: string; answer: string }[];
}

/** The pitch used across all recruitment pages. */
export const JOBS_PITCH =
  "Keep 100% of the posted fee — firms pay the booking fee. Choose the appearances you want and get paid by card through Stripe. No minimum commitment.";

/** Short guarantee line for attorney hero banners. */
export const JOBS_GUARANTEE =
  "Keep 100% of the posted fee — firms pay the booking fee.";

export const ASSIGNMENT_TYPES = [
  "Case management & status conferences",
  "Law & motion / argued hearings",
  "Emergency motions & orders shortening time",
  "Summary eviction calendars",
  "Deposition coverage (in-person & remote)",
  "Settlement conferences",
  "Probate & family law appearances",
  "Workers’ compensation hearings (Hearing & Appeals Officers)",
] as const;

/**
 * Nevada markets for attorney recruitment SEO, one per county (or county
 * group). Fee ranges are guidance until there is real order history.
 */
export const JOB_MARKETS: JobMarket[] = [
  {
    slug: "clark-county",
    name: "Las Vegas and Clark County",
    label: "Las Vegas",
    title: "Las Vegas Appearance Attorney Jobs — Keep 100% of the Fee",
    heading: "Las Vegas & Clark County Appearance Attorney Jobs",
    description:
      "Las Vegas appearance attorney jobs at the Regional Justice Center, Family Court, and Henderson and North Las Vegas justice courts. You keep 100% of the posted fee. Join free.",
    intro:
      "Clark County carries most of Nevada's court volume. Pick up status checks, motion calendars, Family Court hearings, and justice court appearances at the Regional Justice Center and around the valley. See the offer, accept only what fits your schedule, and keep 100% of the posted fee.",
    venues: [
      "Regional Justice Center (Eighth Judicial District Court & Las Vegas Justice Court)",
      "Family Courts and Services Center (Pecos Road)",
      "Henderson and North Las Vegas justice and municipal courts",
      "Nevada Hearings Division, 2200 S. Rancho Dr. (workers' comp)",
      "Deposition offices across the Las Vegas valley",
    ],
    whyHere: [
      "Nevada's highest court volume",
      "District, justice, family, and workers' comp venues within a short drive",
      "Out-of-state and Reno firms need Las Vegas local counsel",
    ],
    keywords: [
      "Las Vegas appearance attorney jobs",
      "Clark County appearance attorney",
      "per diem attorney Las Vegas",
      "court appearance attorney jobs Las Vegas",
      "freelance attorney work Las Vegas",
    ],
    countySlugs: ["clark-county"],
    countyKeys: ["Clark"],
    faqs: [
      {
        question: "How much do Las Vegas appearance attorney jobs pay?",
        answer:
          "Firms set the fee on each request. Routine Las Vegas appearances are guided at roughly $150–200 and law & motion around $200–260, with same-day requests often higher. You keep 100% of the posted fee; the hiring firm pays the booking fee separately.",
      },
    ],
  },
  {
    slug: "washoe-county",
    name: "Reno, Sparks and Washoe County",
    label: "Reno",
    title: "Reno Appearance Attorney Jobs — Keep 100% of the Fee",
    heading: "Reno & Washoe County Appearance Attorney Jobs",
    description:
      "Reno and Sparks appearance attorney jobs at the Second Judicial District Court, Family Division, and Reno and Sparks justice courts. Keep 100% of the posted fee. Join free.",
    intro:
      "Washoe County is Northern Nevada's main venue, and Las Vegas firms regularly need Reno counsel for short calendars. Cover the Second Judicial District Court, the Family Division, and the Reno and Sparks justice courts.",
    venues: [
      "Second Judicial District Court (75 Court St.)",
      "Family Division, Reno Justice Court, and Reno Municipal Court (1 S. Sierra St.)",
      "Sparks Justice and Municipal Courts",
      "Incline Village Justice Court",
    ],
    whyHere: [
      "Las Vegas firms avoid a flight north by hiring Reno counsel",
      "Many district court hearings run on Zoom",
      "Carson City and Lyon County are easy add-ons",
    ],
    keywords: [
      "Reno appearance attorney jobs",
      "Washoe County appearance attorney",
      "per diem attorney Reno",
      "Sparks appearance attorney",
    ],
    countySlugs: ["washoe-county"],
    countyKeys: ["Washoe"],
  },
  {
    slug: "carson-city",
    name: "Carson City, Douglas, Lyon and Storey",
    label: "Carson City",
    title: "Carson City Appearance Attorney Jobs — Keep 100% of the Fee",
    heading: "Carson City & Carson Valley Appearance Attorney Jobs",
    description:
      "Appearance attorney jobs at the First, Third, and Ninth Judicial District Courts and nearby justice courts — Carson City, Minden, Yerington, Fernley, Dayton. Keep 100% of the posted fee.",
    intro:
      "The capital region covers the First Judicial District Court in Carson City, the Ninth in Minden, the Third in Yerington, and justice courts in Fernley, Dayton, and Stateline. Northern Nevada workers' comp hearings are also in Carson City.",
    venues: [
      "First Judicial District Court & Carson City Justice / Municipal Court",
      "Ninth Judicial District Court & East Fork Justice Court (Minden)",
      "Third Judicial District Court (Yerington); Canal and Dayton justice courts",
      "Nevada Hearings Division, 1050 E. William St. (workers' comp)",
    ],
    whyHere: [
      "State agency and judicial review matters in the capital",
      "Northern Nevada workers' comp hearings in Carson City",
      "Several rural courts within an hour of Carson City",
    ],
    keywords: [
      "Carson City appearance attorney jobs",
      "Douglas County appearance attorney",
      "Minden appearance attorney",
      "Lyon County appearance attorney",
    ],
    countySlugs: ["carson-city", "douglas-county", "lyon-county"],
    countyKeys: ["Carson City", "Douglas", "Lyon", "Storey"],
  },
  {
    slug: "nye-county",
    name: "Pahrump and Nye County",
    label: "Pahrump",
    title: "Pahrump Appearance Attorney Jobs | Nye County — Keep 100% of the Fee",
    heading: "Pahrump & Nye County Appearance Attorney Jobs",
    description:
      "Appearance attorney jobs at the Fifth Judicial District Court and Pahrump Justice Court, and in Tonopah. Keep 100% of the posted fee. Join free.",
    intro:
      "Nye County's busiest courts are in Pahrump, a common add-on for Las Vegas attorneys. The Fifth Judicial District Court also sits in Tonopah.",
    venues: [
      "Fifth Judicial District Court (Pahrump and Tonopah)",
      "Pahrump Justice Court",
    ],
    whyHere: [
      "Fewer local attorneys than Las Vegas",
      "Reachable from the Las Vegas valley",
    ],
    keywords: ["Pahrump appearance attorney", "Nye County appearance attorney jobs"],
    countySlugs: ["nye-county"],
    countyKeys: ["Nye", "Esmeralda"],
  },
  {
    slug: "elko-county",
    name: "Elko and Northeastern Nevada",
    label: "Elko",
    title: "Elko Appearance Attorney Jobs | Fourth Judicial District — Keep 100% of the Fee",
    heading: "Elko & Northeastern Nevada Appearance Attorney Jobs",
    description:
      "Appearance attorney jobs at the Fourth Judicial District Court and Elko Justice Court, plus Humboldt, Lander, Eureka, and White Pine courts. Keep 100% of the posted fee.",
    intro:
      "Northeastern Nevada is a long drive from Reno and Las Vegas, so out-of-town firms would rather hire a local attorney for a short calendar than travel.",
    venues: [
      "Fourth Judicial District Court & Elko Justice Court (571 Idaho St.)",
      "Sixth Judicial District Court (Winnemucca)",
      "Seventh Judicial District Court (Ely)",
      "Eleventh Judicial District Court (Battle Mountain)",
    ],
    whyHere: [
      "Few local attorneys for out-of-town firms to call",
      "Travel-adjusted offers are common",
    ],
    keywords: ["Elko appearance attorney", "Elko County appearance attorney jobs"],
    countySlugs: ["elko-county"],
    countyKeys: ["Elko", "Humboldt", "Lander", "Eureka", "White Pine"],
  },
];

export function getJobMarketBySlug(slug: string): JobMarket | undefined {
  return JOB_MARKETS.find((m) => m.slug === slug);
}

/**
 * The recruitment market for a county page. A market whose primary county is
 * this one wins over a regional market that also lists it.
 */
export function getJobMarketForCounty(countySlug: string): JobMarket | undefined {
  return (
    JOB_MARKETS.find((m) => m.countySlugs[0] === countySlug) ??
    JOB_MARKETS.find((m) => m.countySlugs.includes(countySlug))
  );
}

export function getAllJobMarketSlugs(): string[] {
  return JOB_MARKETS.map((m) => m.slug);
}
