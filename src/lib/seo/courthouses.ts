export interface CourthouseSeoPage {
  slug: string;
  name: string;
  /** Short label for titles, e.g. "Regional Justice Center" */
  shortName: string;
  /** County key as stored on requests (matches NV_COUNTIES). */
  county: string;
  countySlug: string;
  /** Job market slug under /appearance-attorney-jobs/[slug] */
  jobMarketSlug: string;
  city: string;
  address: string;
  title: string;
  heading: string;
  description: string;
  intro: string;
  whyHere: string[];
  commonWork: string[];
  keywords: string[];
  faqs: { question: string; answer: string }[];
}

/**
 * Priority Nevada courthouse landers for attorney recruitment SEO.
 * Addresses match `src/lib/courthouses.ts` (verified Dec 2026).
 */
export const COURTHOUSE_SEO_PAGES: CourthouseSeoPage[] = [
  {
    slug: "regional-justice-center",
    name: "Regional Justice Center",
    shortName: "Regional Justice Center",
    county: "Clark",
    countySlug: "clark-county",
    jobMarketSlug: "clark-county",
    city: "Las Vegas",
    address: "200 Lewis Ave., Las Vegas, NV 89155",
    title: "Regional Justice Center Appearance Attorney Jobs | Las Vegas",
    heading: "Appearance Attorney Jobs at the Regional Justice Center",
    description:
      "Paid appearance work at the Regional Justice Center in downtown Las Vegas — Eighth Judicial District Court and Las Vegas Justice Court. Keep 100% of the posted fee. Join free.",
    intro:
      "The Regional Justice Center houses the Eighth Judicial District Court's civil and criminal departments and the Las Vegas Justice Court. Attorneys already in the building can pick up paid status checks, motion calendars, and justice court appearances without chasing firms for invoices.",
    whyHere: [
      "Nevada's busiest courthouse",
      "District and justice court calendars under one roof",
      "Out-of-state and Reno firms regularly need Las Vegas local counsel",
    ],
    commonWork: [
      "Status checks and calendar calls",
      "Civil motion calendars and Discovery Commissioner hearings",
      "Justice court civil, eviction, and small claims calendars",
      "Criminal arraignments and preliminary hearings",
    ],
    keywords: [
      "Regional Justice Center appearance attorney",
      "Eighth Judicial District Court appearance attorney jobs",
      "Las Vegas appearance attorney",
      "Las Vegas Justice Court appearance attorney",
    ],
    faqs: [
      {
        question: "Are there appearance attorney jobs at the Regional Justice Center?",
        answer:
          "Yes. Hiring firms post Regional Justice Center coverage requests on Nevada Appearances. You see the fee before you accept, keep 100% of the posted fee, and get paid by card through Stripe.",
      },
      {
        question: "Can I cover RJC hearings remotely?",
        answer:
          "Sometimes. Many Eighth Judicial District Court departments allow Zoom appearances under Supreme Court Rules Part IX-B and their department guidelines. The posting says whether the appearance is remote or in person.",
      },
    ],
  },
  {
    slug: "clark-county-family-court",
    name: "Family Courts and Services Center",
    shortName: "Clark County Family Court",
    county: "Clark",
    countySlug: "clark-county",
    jobMarketSlug: "clark-county",
    city: "Las Vegas",
    address: "601 N. Pecos Rd., Las Vegas, NV 89155",
    title: "Clark County Family Court Appearance Attorney Jobs | Las Vegas",
    heading: "Appearance Attorney Jobs at Clark County Family Court",
    description:
      "Paid family law appearance work at the Eighth Judicial District Court's Family Division on Pecos Road, Las Vegas. Keep 100% of the posted fee. Join free.",
    intro:
      "The Family Division of the Eighth Judicial District Court sits at the Family Courts and Services Center on North Pecos Road. Family law firms with stacked calendars hire local counsel for motion hearings and case management conferences.",
    whyHere: [
      "High-volume family law calendars",
      "Firms often double-booked between Pecos Road and the RJC",
      "Many routine hearings are short and predictable",
    ],
    commonWork: [
      "Family motion hearings",
      "Case management conferences",
      "Protection order hearings",
      "Guardianship and juvenile calendars",
    ],
    keywords: [
      "Clark County Family Court appearance attorney",
      "Las Vegas family law appearance attorney jobs",
      "Family Courts and Services Center attorney",
    ],
    faqs: [
      {
        question: "Where is Clark County Family Court?",
        answer:
          "The Family Courts and Services Center is at 601 N. Pecos Rd., Las Vegas, NV 89155.",
      },
    ],
  },
  {
    slug: "henderson-justice-court",
    name: "Henderson Justice Court",
    shortName: "Henderson",
    county: "Clark",
    countySlug: "clark-county",
    jobMarketSlug: "clark-county",
    city: "Henderson",
    address: "243 Water St., Henderson, NV 89015",
    title: "Henderson Justice Court Appearance Attorney Jobs",
    heading: "Appearance Attorney Jobs at Henderson Justice Court",
    description:
      "Paid appearance work at Henderson Justice and Municipal Courts, 243 Water St. Keep 100% of the posted fee. Join free.",
    intro:
      "Henderson's justice and municipal courts share the building on Water Street. Firms covering southeast-valley matters hire local counsel for civil, eviction, and misdemeanor calendars.",
    whyHere: [
      "Justice and municipal court calendars in one building",
      "Short drive from much of the Las Vegas valley",
    ],
    commonWork: [
      "Justice court civil and small claims",
      "Summary eviction hearings",
      "Misdemeanor arraignments and status checks",
    ],
    keywords: [
      "Henderson Justice Court appearance attorney",
      "Henderson Municipal Court attorney",
      "Henderson NV appearance attorney jobs",
    ],
    faqs: [
      {
        question: "Where is Henderson Justice Court?",
        answer:
          "Henderson Justice Court and Henderson Municipal Court are both at 243 Water St., Henderson, NV 89015.",
      },
    ],
  },
  {
    slug: "north-las-vegas-justice-court",
    name: "North Las Vegas Justice Court",
    shortName: "North Las Vegas",
    county: "Clark",
    countySlug: "clark-county",
    jobMarketSlug: "clark-county",
    city: "North Las Vegas",
    address: "2428 N. Martin Luther King Blvd., North Las Vegas, NV 89032",
    title: "North Las Vegas Justice Court Appearance Attorney Jobs",
    heading: "Appearance Attorney Jobs at North Las Vegas Justice Court",
    description:
      "Paid appearance work at North Las Vegas Justice Court, 2428 N. Martin Luther King Blvd. Keep 100% of the posted fee. Join free.",
    intro:
      "North Las Vegas Justice Court handles civil, small claims, eviction, and misdemeanor calendars for the northern valley. The North Las Vegas Municipal Court is a separate building on Las Vegas Boulevard North.",
    whyHere: [
      "Steady justice court civil and eviction calendars",
      "Firms covering the whole valley need a North Las Vegas option",
    ],
    commonWork: [
      "Summary eviction hearings",
      "Justice court civil and small claims",
      "Misdemeanor and preliminary hearing calendars",
    ],
    keywords: [
      "North Las Vegas Justice Court appearance attorney",
      "North Las Vegas appearance attorney jobs",
    ],
    faqs: [
      {
        question: "Is North Las Vegas Municipal Court in the same building?",
        answer:
          "No. North Las Vegas Justice Court is at 2428 N. Martin Luther King Blvd.; the Municipal Court is at 2332 Las Vegas Blvd. North, Ste. 100.",
      },
    ],
  },
  {
    slug: "second-judicial-district-court",
    name: "Second Judicial District Court",
    shortName: "Second Judicial District",
    county: "Washoe",
    countySlug: "washoe-county",
    jobMarketSlug: "washoe-county",
    city: "Reno",
    address: "75 Court St., Reno, NV 89501",
    title: "Second Judicial District Court Appearance Attorney Jobs | Reno",
    heading: "Appearance Attorney Jobs at the Second Judicial District Court",
    description:
      "Paid appearance work at the Second Judicial District Court, 75 Court St., Reno. Keep 100% of the posted fee. Join free.",
    intro:
      "Washoe County's general-jurisdiction court sits on Court Street in downtown Reno, with the Family Division a few blocks away at 1 South Sierra Street. Las Vegas firms regularly need Reno counsel for short calendars.",
    whyHere: [
      "Northern Nevada's main district court",
      "Las Vegas and out-of-state firms need Reno local counsel",
      "Many hearings run on Zoom, listed on the court's Online Hearings page",
    ],
    commonWork: [
      "Status hearings and pretrial conferences",
      "Civil motion hearings",
      "Probate and guardianship calendars",
      "Business court matters",
    ],
    keywords: [
      "Second Judicial District Court appearance attorney",
      "Reno appearance attorney jobs",
      "Washoe County appearance attorney",
    ],
    faqs: [
      {
        question: "Where is the Second Judicial District Court?",
        answer:
          "General jurisdiction is at 75 Court St., Reno, NV 89501. The Family Division is at 1 S. Sierra St., Reno, NV 89501.",
      },
    ],
  },
  {
    slug: "reno-justice-court",
    name: "Reno Justice Court",
    shortName: "Reno Justice Court",
    county: "Washoe",
    countySlug: "washoe-county",
    jobMarketSlug: "washoe-county",
    city: "Reno",
    address: "1 S. Sierra St., Reno, NV 89501",
    title: "Reno Justice Court Appearance Attorney Jobs",
    heading: "Appearance Attorney Jobs at Reno Justice Court",
    description:
      "Paid appearance work at Reno Justice Court, 1 S. Sierra St. Keep 100% of the posted fee. Join free.",
    intro:
      "Reno Justice Court shares 1 South Sierra Street with Reno Municipal Court and the Family Division. Firms hire local counsel for civil, eviction, and misdemeanor calendars.",
    whyHere: [
      "Justice, municipal, and family calendars at one address",
      "Short walk from the district court on Court Street",
    ],
    commonWork: [
      "Summary eviction hearings",
      "Justice court civil and small claims",
      "Misdemeanor arraignments and preliminary hearings",
    ],
    keywords: ["Reno Justice Court appearance attorney", "Reno eviction hearing attorney"],
    faqs: [
      {
        question: "Where is Reno Justice Court?",
        answer: "Reno Justice Court is at 1 S. Sierra St., Reno, NV 89501.",
      },
    ],
  },
  {
    slug: "sparks-justice-court",
    name: "Sparks Justice Court",
    shortName: "Sparks",
    county: "Washoe",
    countySlug: "washoe-county",
    jobMarketSlug: "washoe-county",
    city: "Sparks",
    address: "1675 E. Prater Way, Ste. 107, Sparks, NV 89434",
    title: "Sparks Justice Court Appearance Attorney Jobs",
    heading: "Appearance Attorney Jobs at Sparks Justice Court",
    description:
      "Paid appearance work at Sparks Justice Court, 1675 E. Prater Way. Keep 100% of the posted fee. Join free.",
    intro:
      "Sparks Justice Court handles civil, small claims, eviction, and misdemeanor matters for Sparks and eastern Washoe County.",
    whyHere: ["Easy add-on for Reno-based attorneys", "Steady justice court calendars"],
    commonWork: [
      "Summary eviction hearings",
      "Justice court civil and small claims",
      "Misdemeanor calendars",
    ],
    keywords: ["Sparks Justice Court appearance attorney", "Sparks NV appearance attorney"],
    faqs: [
      {
        question: "Where is Sparks Justice Court?",
        answer: "Sparks Justice Court is at 1675 E. Prater Way, Ste. 107, Sparks, NV 89434.",
      },
    ],
  },
  {
    slug: "first-judicial-district-court",
    name: "First Judicial District Court",
    shortName: "First Judicial District",
    county: "Carson City",
    countySlug: "carson-city",
    jobMarketSlug: "carson-city",
    city: "Carson City",
    address: "885 E. Musser St., Ste. 3031, Carson City, NV 89701",
    title: "First Judicial District Court Appearance Attorney Jobs | Carson City",
    heading: "Appearance Attorney Jobs at the First Judicial District Court",
    description:
      "Paid appearance work at the First Judicial District Court, 885 E. Musser St., Carson City. Keep 100% of the posted fee. Join free.",
    intro:
      "The First Judicial District Court serves Carson City and Storey County from the courthouse on East Musser Street, which it shares with the Carson City Justice / Municipal Court. Petitions for judicial review of state agency decisions are a regular part of its calendar.",
    whyHere: [
      "State capital: agency and judicial review matters",
      "District and justice court calendars in one building",
      "Las Vegas firms need Carson City coverage",
    ],
    commonWork: [
      "Civil motion hearings",
      "Petitions for judicial review",
      "Criminal and family calendars",
    ],
    keywords: [
      "First Judicial District Court appearance attorney",
      "Carson City appearance attorney jobs",
    ],
    faqs: [
      {
        question: "Which counties does the First Judicial District Court serve?",
        answer:
          "Carson City and Storey County. Storey County matters are heard at the courthouse in Virginia City.",
      },
    ],
  },
];

export function getCourthouseSeoBySlug(
  slug: string
): CourthouseSeoPage | undefined {
  return COURTHOUSE_SEO_PAGES.find((c) => c.slug === slug);
}

export function getAllCourthouseSeoSlugs(): string[] {
  return COURTHOUSE_SEO_PAGES.map((c) => c.slug);
}
