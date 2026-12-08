export const APP_NAME = "Nevada Appearances";
export const APP_TAGLINE = "Nevada's appearance attorney marketplace";
export const APP_GUARANTEE = "Only pay if you get matched.";
/** Public contact address (custom-domain mailbox — see SETUP.md before launch). */
export const CONTACT_EMAIL = "info@nevadaappearances.com";
/** Legal operator named in Terms and Privacy. Owner must confirm the Nevada entity before launch (SETUP.md). */
export const OPERATOR_NAME = "the owner of nevadaappearances.com";
/** Ops inbox for create / signup / payment / alert notices. */
export const OPS_NOTIFY_EMAIL = CONTACT_EMAIL;
/**
 * Flat matched booking fee ($19.99) charged to the hiring firm on accept.
 * NEXT_PUBLIC_ so the client checkout page and the server charge read the same
 * build-time value (a non-public env var is undefined in client components).
 */
const DEFAULT_PLATFORM_FEE_CENTS = 1999;
const configuredFeeCents = Number(process.env.NEXT_PUBLIC_PLATFORM_FEE_CENTS);
export const PLATFORM_FEE_CENTS =
  Number.isInteger(configuredFeeCents) && configuredFeeCents >= 0
    ? configuredFeeCents
    : DEFAULT_PLATFORM_FEE_CENTS;

export const USER_ROLES = ["firm", "attorney"] as const;

/** User-facing labels for the two account types. */
export const ROLE_COPY = {
  firm: {
    shortLabel: "Hiring firm",
    label: "Hiring firm / attorney",
    badge: "Hiring account",
    tagline: "I need to hire an appearance attorney",
    signupTitle: "Create a hiring account",
    signupSubtitle:
      "Post appearance requests and get matched with Nevada appearance attorneys.",
    onboardingTitle: "Set up your hiring account",
    onboardingSubtitle:
      "This account is for law firms and attorneys who need coverage — not for accepting appearance jobs.",
    dashboardTitle: "Hiring dashboard",
    dashboardSubtitle: "Manage your appearance requests",
  },
  attorney: {
    shortLabel: "Appearance attorney",
    label: "Appearance attorney",
    badge: "Appearance attorney",
    tagline: "I accept appearance jobs",
    signupTitle: "Create an appearance attorney account",
    signupSubtitle:
      "Keep 100% of the posted fee — firms pay the booking fee. Browse open Nevada appearance jobs and accept work that fits your schedule.",
    onboardingTitle: "Set up your appearance attorney profile",
    onboardingSubtitle:
      "This account is for attorneys who take appearance jobs — not for posting hiring requests. You keep 100% of the posted fee.",
    dashboardTitle: "Appearance attorney dashboard",
    dashboardSubtitle: "Open jobs in your coverage counties",
  },
} as const;

export const APPEARANCE_TYPES = [
  { value: "hearing", label: "Hearing", description: "Court hearing coverage" },
  { value: "deposition", label: "Deposition", description: "Cover or take a deposition" },
] as const;

/**
 * Nevada district, justice, and municipal court hearing types, plus workers'
 * compensation hearings before the Department of Administration Hearings
 * Division. Deposition is an appearance type, not a hearing — see
 * DEPOSITION_HEARING_TYPE.
 */
export const HEARING_TYPE_GROUPS = [
  {
    label: "Case management",
    types: [
      "Status check",
      "Rule 16 scheduling conference",
      "Calendar call",
      "Pretrial conference",
      "Trial readiness conference",
    ],
  },
  {
    label: "Orders to show cause",
    types: [
      "OSC re contempt",
      "OSC re dismissal",
      "OSC re sanctions",
      "Default / default judgment hearing",
    ],
  },
  {
    label: "Law and motion",
    types: [
      "Motion to dismiss (NRCP 12(b))",
      "Motion to strike",
      "Motion to quash service",
      "Motion to compel arbitration",
      "Motion for judgment on the pleadings",
      "Special motion to dismiss (anti-SLAPP)",
    ],
  },
  {
    label: "Discovery",
    types: [
      "Discovery Commissioner hearing",
      "Motion to compel",
      "Motion for protective order",
      "Motion to quash subpoena",
      "Motion for discovery sanctions",
    ],
  },
  {
    label: "Dispositive motions",
    types: [
      "Motion for summary judgment",
      "Motion for partial summary judgment",
    ],
  },
  {
    label: "Emergency relief",
    types: [
      "Emergency motion / order shortening time",
      "Temporary restraining order (TRO) hearing",
      "Preliminary injunction hearing",
    ],
  },
  {
    label: "Settlement",
    types: [
      "Settlement conference",
      "Short trial / arbitration status check",
      "Motion to enforce settlement",
    ],
  },
  {
    label: "Class actions",
    types: [
      "Class certification hearing",
      "Preliminary approval of class settlement",
      "Final approval of class settlement",
    ],
  },
  {
    label: "Trial and evidence",
    types: [
      "Hearing on motions in limine",
      "Evidentiary hearing",
      "Default prove-up",
      "Short trial",
      "Bench trial",
      "Jury trial",
    ],
  },
  {
    label: "Postjudgment",
    types: [
      "Attorney's fees motion",
      "Motion to retax costs",
      "Motion for new trial",
      "Motion for judgment as a matter of law",
      "Judgment debtor examination",
    ],
  },
  {
    label: "Workers' compensation (Hearings Division)",
    types: [
      "Workers' comp Hearing Officer hearing",
      "Workers' comp Appeals Officer hearing",
      "Workers' comp Appeals Officer settlement conference",
      "Workers' comp Appeals Officer status conference",
    ],
  },
  {
    label: "Family law",
    types: [
      "Family motion hearing",
      "Case management conference (family)",
      "Protection order hearing",
      "Family law evidentiary hearing / trial",
    ],
  },
  {
    label: "Probate and guardianship",
    types: [
      "Probate petition hearing",
      "Trust petition hearing",
      "Guardianship hearing",
      "Accounting hearing",
      "Petition for distribution hearing",
    ],
  },
  {
    label: "Criminal",
    types: [
      "Arraignment",
      "Bail / custody status hearing",
      "Preliminary hearing (justice court)",
      "Criminal motion hearing",
      "Entry of plea",
      "Criminal trial",
      "Sentencing",
      "Probation revocation hearing",
    ],
  },
  {
    label: "Juvenile dependency",
    types: [
      "Protective custody hearing",
      "Adjudicatory hearing",
      "Disposition hearing",
      "Review hearing",
      "Permanency hearing",
    ],
  },
  {
    label: "Small claims and eviction",
    types: [
      "Small claims trial",
      "Summary eviction hearing",
      "Eviction / landlord-tenant motion",
    ],
  },
  {
    label: "Appeals",
    types: [
      "Oral argument (Nevada Supreme Court)",
      "Oral argument (Nevada Court of Appeals)",
      "Appeal from justice or municipal court",
    ],
  },
  {
    label: "Other",
    types: ["Other"],
  },
] as const;

/** Hearings held before Nevada workers' compensation hearing and appeals officers. */
export const WORKERS_COMP_HEARING_TYPES: readonly string[] =
  HEARING_TYPE_GROUPS.find(
    (group) => group.label === "Workers' compensation (Hearings Division)"
  )!.types;

export type SelectableHearingType =
  (typeof HEARING_TYPE_GROUPS)[number]["types"][number];

export type HearingTypeGroupLabel =
  (typeof HEARING_TYPE_GROUPS)[number]["label"];

export const HEARING_TYPES: readonly SelectableHearingType[] =
  HEARING_TYPE_GROUPS.flatMap((group) => [...group.types]);

export function getHearingTypeGroupsForAppearance(
  appearanceType: (typeof APPEARANCE_TYPES)[number]["value"]
): (typeof HEARING_TYPE_GROUPS)[number][] {
  if (appearanceType === "deposition") return [];
  return [...HEARING_TYPE_GROUPS];
}

export function getHearingTypesForAppearance(
  appearanceType: (typeof APPEARANCE_TYPES)[number]["value"]
): SelectableHearingType[] {
  return getHearingTypeGroupsForAppearance(appearanceType).flatMap((group) => [
    ...group.types,
  ]);
}

/** Stored on deposition requests for display; not selectable as a hearing type. */
export const DEPOSITION_HEARING_TYPE = "Deposition" as const;

export const DEFAULT_HEARING_TYPE_BY_APPEARANCE: Record<
  (typeof APPEARANCE_TYPES)[number]["value"],
  SelectableHearingType | typeof DEPOSITION_HEARING_TYPE
> = {
  hearing: "Status check",
  deposition: DEPOSITION_HEARING_TYPE,
};

export const PRACTICE_AREAS = [
  "Civil Litigation",
  "Employment",
  "Personal Injury",
  "Family Law",
  "Probate",
  "Landlord-Tenant / Eviction",
  "Workers' Compensation",
  "Business Litigation",
  "Insurance Defense",
  "Other",
] as const;

/** Nevada's 16 counties plus Carson City (a consolidated municipality). */
export const NV_COUNTIES = [
  "Carson City", "Churchill", "Clark", "Douglas", "Elko", "Esmeralda", "Eureka",
  "Humboldt", "Lander", "Lincoln", "Lyon", "Mineral", "Nye", "Pershing",
  "Storey", "Washoe", "White Pine",
] as const;

/** "Clark" → "Clark County"; Carson City is a consolidated municipality, not a county. */
export function formatCountyName(county: string): string {
  if (county === "Carson City" || county.endsWith(" County")) return county;
  return `${county} County`;
}

/** Most populous county; default selection on the request form. */
export const DEFAULT_COUNTY: (typeof NV_COUNTIES)[number] = "Clark";

export const CASE_TYPES = [
  "Bankruptcy",
  "Civil Case",
  "Criminal",
  "Family Law",
  "Federal",
  "Immigration",
  "Other",
  "Probate",
  "Eviction / Landlord-Tenant",
  "Workers' Compensation",
] as const;

export const MAX_ATTACHMENTS = 5;
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB
export const MIN_DEPOSITION_HOURS = 1;
export const MAX_DEPOSITION_HOURS = 8;
export const DEFAULT_DEPOSITION_HOURS = 2;

/** Midpoint hourly rates (cents) by attorney experience tier */
export const DEPOSITION_HOURLY_CENTS_BY_TIER = {
  minimum: 15000, // $150/hr — new attorney (0–3 years), range $125–175
  recommended: 21250, // $212.50/hr — mid-level litigator, range $175–250
  better_offer: 32500, // $325/hr — experienced litigator (7+ years), range $250–400+
} as const;

export const DEPOSITION_TIER_EXPERIENCE = {
  minimum: "New attorney (0–3 years)",
  recommended: "Mid-level litigator",
  better_offer: "Experienced litigator (7+ years)",
} as const;

export const DEPOSITION_TIER_RATE_RANGE = {
  minimum: "$125–175/hr",
  recommended: "$175–250/hr",
  better_offer: "$250–400+/hr",
} as const;
export const ALLOWED_ATTACHMENT_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
] as const;

export const REQUEST_STATUSES = [
  "open",
  "processing",
  "matched",
  "completed",
  "expired",
  "cancelled",
] as const;
