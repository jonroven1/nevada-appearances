import { APP_NAME } from "@/lib/constants";

/**
 * Nevada workers' compensation hearing venues for SEO. Nevada has no WCAB:
 * contested claims go to a Hearing Officer, then an Appeals Officer, in the
 * Department of Administration, Hearings Division (NRS 616C.315–616C.370).
 * Offices verified Dec 2026 at hearings.nv.gov/contact-us.
 */
export interface WcHearingVenue {
  slug: string;
  name: string;
  /** City used in headings, e.g. "Las Vegas" */
  city: string;
  title: string;
  heading: string;
  description: string;
  intro: string;
  /** Hearing Officer office. */
  address: string;
  /** Appeals Officer office (same building, different suite). */
  appealsAddress: string;
  phone: string;
  appealsPhone: string;
  region: string;
  counties: string[];
  whyHere: string[];
  keywords: string[];
  localGuide: string;
}

export const HEARING_REP_PITCH =
  "Keep 100% of the posted fee — firms pay the booking fee. Cover Nevada workers' compensation hearings at the Hearings Division office you already know, and accept only the hearings that fit.";

export const WC_ASSIGNMENT_TYPES = [
  "Hearing Officer hearings (claim denials, benefit disputes)",
  "Appeals Officer hearings",
  "Appeals Officer settlement conferences",
  "Appeals Officer status and pre-hearing conferences",
  "Telephonic appearances where the officer allows them",
] as const;

export const WHY_HEARING_REPS_JOIN = [
  "Hearing and Appeals Officer calendars run every weekday in Las Vegas and Carson City — firms need local coverage when staff counsel is double-booked.",
  "You pick the counties you cover. Skip the rest.",
  "See the offered rate before you accept. No subscription and no minimum commitment.",
  "Fill open mornings between your own files without chasing a public job board.",
  "Get paid through Stripe once you appear and submit your appearance report.",
] as const;

export const HEARING_REP_FAQS = [
  {
    question: "Does Nevada have a workers' compensation appeals board like California's WCAB?",
    answer:
      "No. In Nevada, a disputed claim decision goes first to a Hearing Officer and then, on appeal, to an Appeals Officer. Both sit in the Nevada Department of Administration, Hearings Division, with offices in Las Vegas and Carson City. Appeals Officer decisions can be taken to district court on petition for judicial review.",
  },
  {
    question: `Why should workers' comp attorneys join ${APP_NAME}?`,
    answer:
      "Claimant and defense firms, insurers' counsel, and out-of-area attorneys need someone on the ground at the right Hearings Division office. You join free, list the counties you cover, review matching requests, and accept only the hearings that fit your calendar.",
  },
  {
    question: "Do I need a Nevada license?",
    answer:
      "Yes. Appearance assignments on this platform currently require an active State Bar of Nevada membership. Our team confirms your bar number against the State Bar of Nevada directory before you can accept jobs.",
  },
  {
    question: "Where are Nevada workers' compensation hearings held?",
    answer:
      "Southern Nevada hearings are at 2200 S. Rancho Drive in Las Vegas (Hearing Officers in Suite 150, Appeals Officers in Suite 220). Northern Nevada hearings are at 1050 E. William Street in Carson City (Hearing Officers in Suite 400, Appeals Officers in Suite 450). The Hearings Division lists no Reno office.",
  },
  {
    question: "What kinds of workers' comp appearances are posted?",
    answer:
      "Typical requests include Hearing Officer hearings, Appeals Officer hearings, settlement conferences, and status conferences. The posting lists the office, hearing type, and offered rate. Check the notice for whether the officer allows a telephonic appearance.",
  },
  {
    question: "How do I get paid for a workers' compensation appearance?",
    answer:
      "After you accept a matched assignment and complete Stripe payout setup, the appearance fee (100% of the posted rate) is released after you appear and submit your appearance report. You see the offered rate before you commit.",
  },
] as const;

export const WC_VENUES: WcHearingVenue[] = [
  {
    slug: "las-vegas",
    name: "Nevada Hearings Division – Las Vegas",
    city: "Las Vegas",
    title: "Las Vegas Workers' Comp Hearing Coverage | Hearing & Appeals Officers",
    heading: "Las Vegas workers' comp hearings: coverage & appearance jobs",
    description:
      "Workers' compensation hearing coverage at the Nevada Hearings Division, 2200 S. Rancho Dr., Las Vegas — Hearing Officer and Appeals Officer calendars. Attorneys keep 100% of the posted fee.",
    intro:
      "Southern Nevada workers' compensation disputes are heard at the Department of Administration, Hearings Division, on South Rancho Drive. Hearing Officers sit in Suite 150 and Appeals Officers in Suite 220 of the same building. Firms that are stacked on a given morning hire local counsel rather than ask for a continuance.",
    address: "2200 S. Rancho Dr., Ste. 150, Las Vegas, NV 89102",
    appealsAddress: "2200 S. Rancho Dr., Ste. 220, Las Vegas, NV 89102",
    phone: "(702) 486-2525",
    appealsPhone: "(702) 486-2527",
    region: "Southern Nevada",
    counties: ["Clark", "Nye", "Lincoln", "Esmeralda"],
    whyHere: [
      "Statewide-volume calendar: most Nevada claims arise in Clark County",
      "Hearing Officer and Appeals Officer matters in one building",
      "Out-of-state and Reno-based firms need Las Vegas coverage",
    ],
    keywords: [
      "Las Vegas workers compensation hearing attorney",
      "Nevada appeals officer hearing coverage",
      "Nevada hearing officer workers comp appearance",
      "2200 S Rancho Drive hearings division",
    ],
    localGuide:
      "The Las Vegas Hearings Division is at 2200 S. Rancho Drive. Hearing Officer matters are in Suite 150 ((702) 486-2525) and Appeals Officer matters in Suite 220 ((702) 486-2527). The division posts weekly Hearing Officer calendars for Las Vegas on hearings.nv.gov. Offices are open 8 a.m. to 5 p.m. Pacific, Monday through Friday, and close on Nevada legal holidays. Bring the notice of hearing and confirm with the hiring firm whether the matter is before a Hearing Officer or an Appeals Officer — they are separate files with separate evidence submissions.",
  },
  {
    slug: "carson-city",
    name: "Nevada Hearings Division – Carson City",
    city: "Carson City",
    title: "Carson City Workers' Comp Hearing Coverage | Northern Nevada",
    heading: "Carson City workers' comp hearings: coverage & appearance jobs",
    description:
      "Workers' compensation hearing coverage at the Nevada Hearings Division, 1050 E. William St., Carson City — the venue for Reno and all Northern Nevada claims. Attorneys keep 100% of the posted fee.",
    intro:
      "Northern Nevada workers' compensation disputes — including claims from Reno, Sparks, and Elko — are heard at the Hearings Division office on East William Street in Carson City. Hearing Officers sit in Suite 400 and Appeals Officers in Suite 450.",
    address: "1050 E. William St., Ste. 400, Carson City, NV 89701",
    appealsAddress: "1050 E. William St., Ste. 450, Carson City, NV 89701",
    phone: "(775) 687-8440",
    appealsPhone: "(775) 687-8420",
    region: "Northern Nevada",
    counties: [
      "Carson City",
      "Washoe",
      "Douglas",
      "Lyon",
      "Storey",
      "Churchill",
      "Elko",
      "Humboldt",
      "Lander",
      "Pershing",
      "Mineral",
      "Eureka",
      "White Pine",
    ],
    whyHere: [
      "Single venue for every Northern Nevada claim, including Washoe County",
      "Las Vegas firms need Carson City coverage without the flight",
      "Reno attorneys can cover it as a short drive",
    ],
    keywords: [
      "Carson City workers compensation hearing attorney",
      "Reno workers comp hearing coverage",
      "Northern Nevada appeals officer hearing",
      "1050 E William Street hearings division",
    ],
    localGuide:
      "The Carson City Hearings Division is at 1050 E. William Street. Hearing Officer matters are in Suite 400 ((775) 687-8440) and Appeals Officer matters in Suite 450 ((775) 687-8420). There is no Reno office, so Washoe County claims are heard here. Offices are open 8 a.m. to 5 p.m. Pacific, Monday through Friday, and close on Nevada legal holidays, including Nevada Day and Family Day.",
  },
];

export const WC_REGIONS = ["Southern Nevada", "Northern Nevada"] as const;

export function getWcVenueBySlug(slug: string): WcHearingVenue | undefined {
  return WC_VENUES.find((venue) => venue.slug === slug);
}

export function getAllWcVenueSlugs(): string[] {
  return WC_VENUES.map((venue) => venue.slug);
}

/** Venue whose service area includes `countyName`. */
export function wcVenuesForCounty(countyName: string): WcHearingVenue[] {
  return WC_VENUES.filter((venue) => venue.counties.includes(countyName));
}
