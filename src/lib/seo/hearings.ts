export interface HearingSeoPage {
  slug: string;
  name: string;
  title: string;
  description: string;
  intro: string;
  whatToExpect: string[];
  leadTime: string;
  pricingNote: string;
  tips: string[];
  relatedCountySlugs?: string[];
  keywords: string[];
  /** Longer explainer sections for hearing types that need more context. */
  guide?: { heading: string; paragraphs: string[] }[];
  faqs?: { question: string; answer: string }[];
  /** Directory courthouse guides (county/courthouse slugs) that hear this type. */
  courthouseGuides?: { countySlug: string; courthouseSlug: string; note: string }[];
}

/** Nevada hearing types for SEO. Keep procedure claims general unless sourced. */
export const HEARING_SEO_PAGES: HearingSeoPage[] = [
  {
    slug: "status-check",
    name: "Status Check",
    title: "Status Check Appearance Attorney | Nevada",
    description:
      "Hire a status check appearance attorney in Nevada. Local counsel for district and justice court status checks — same-day and next-day coverage available.",
    intro:
      "Status checks are among the most common appearance requests in Nevada courts. Firms hire local counsel to report on service, discovery, settlement, or compliance without sending a partner across the state.",
    whatToExpect: [
      "Counsel briefed on the reason the court set the status check",
      "On-record appearance consistent with your written instructions",
      "Post-hearing report with outcome, new dates, and any orders",
    ],
    leadTime: "24–72 hours preferred; same-day coverage is possible with a competitive offer.",
    pricingNote: "Typically priced as a routine appearance — often the most affordable coverage type.",
    tips: [
      "Upload the minute order or notice that set the status check",
      "Note whether the department allows a Zoom appearance",
      "Say what the court needs to hear (service done, settlement pending, etc.)",
    ],
    keywords: [
      "status check appearance attorney Nevada",
      "Las Vegas status check attorney",
      "attorney to cover status check",
    ],
    relatedCountySlugs: ["clark-county", "washoe-county"],
  },
  {
    slug: "calendar-call",
    name: "Calendar Call",
    title: "Calendar Call Appearance Attorney | Nevada",
    description:
      "Hire a calendar call appearance attorney in Nevada. Local counsel to announce ready, request a continuance, or report settlement at calendar call.",
    intro:
      "Calendar call confirms whether a case is ready for its trial stack. Firms hire appearance counsel to announce ready, request a short continuance, or confirm settlement status when trial counsel cannot attend.",
    whatToExpect: [
      "Counsel briefed on readiness, witnesses, exhibits, and settlement posture",
      "On-record appearance consistent with your written instructions",
      "Immediate report of the trial setting or continuance",
    ],
    leadTime: "72 hours preferred.",
    pricingNote: "Often mid-tier depending on contested issues.",
    tips: [
      "State clearly: announce ready, request continuance, or report settlement",
      "Upload the trial order and the pretrial memorandum if filed",
    ],
    keywords: ["calendar call appearance attorney", "Nevada trial stack calendar call coverage"],
  },
  {
    slug: "motion-hearing",
    name: "Motion Hearing",
    title: "Motion Hearing Appearance Attorney | Law & Motion Coverage Nevada",
    description:
      "Hire a motion hearing appearance attorney in Nevada. Coverage for motions to dismiss, summary judgment, discovery motions, and argued hearings.",
    intro:
      "Motion hearings need more preparation than a status check. Nevada Appearances matches firms with attorneys comfortable arguing or submitting on motions to dismiss, summary judgment, and discovery motions.",
    whatToExpect: [
      "Attorney reviews moving and opposing papers",
      "Argue, submit, or request a continuance per your instructions",
      "Detailed post-hearing report including the court's reasoning when stated",
    ],
    leadTime: "72 hours preferred for argued motions; 24–48 hours possible for routine matters.",
    pricingNote: "Priced as law & motion — above routine status check rates.",
    tips: [
      "Attach the motion, opposition, and reply",
      "State clearly: argue vs. submit vs. request continuance",
      "Check whether the department decides the motion on a chambers calendar",
    ],
    keywords: ["motion hearing appearance attorney Nevada", "law and motion appearance attorney Las Vegas"],
  },
  {
    slug: "emergency-motion",
    name: "Emergency Motion / Order Shortening Time",
    title: "Emergency Motion Appearance Attorney | Nevada Same-Day Coverage",
    description:
      "Need an attorney for an emergency motion or order shortening time hearing in Nevada? Get same-day or next-morning local counsel.",
    intro:
      "Emergency motions and motions on an order shortening time move fast. Hiring firms use Nevada Appearances to place local counsel at the courthouse when the hearing is set on short notice.",
    whatToExpect: [
      "Rapid-match broadcast to attorneys available on short notice",
      "Counsel reviews the motion, supporting declaration, and proposed order",
      "Appearance and immediate outcome report",
    ],
    leadTime: "Same-day and next-morning coverage is the norm — post as early as possible.",
    pricingNote: "Often carries a short-lead-time premium.",
    tips: [
      "Upload the motion, declaration, order shortening time, and proposed order",
      "Include proof of service details for counsel",
      "Use a higher pricing tier when the hearing is within 24 hours",
    ],
    keywords: ["emergency motion appearance attorney Nevada", "order shortening time hearing attorney"],
  },
  {
    slug: "summary-eviction",
    name: "Summary Eviction",
    title: "Summary Eviction Hearing Attorney | Nevada Justice Court Coverage",
    description:
      "Hire an appearance attorney for Nevada summary eviction hearings in Las Vegas, Henderson, North Las Vegas, Reno, and Sparks justice courts.",
    intro:
      "Most Nevada evictions run through the justice courts on fast summary calendars. Property management and litigation firms hire local appearance counsel to cover eviction hearings without staffing every justice court.",
    whatToExpect: [
      "Counsel who know justice court eviction calendars",
      "Appearance for landlord or tenant as instructed",
      "Fast post-hearing update — eviction outcomes often need same-day client notice",
    ],
    leadTime: "24–48 hours preferred; same-day coverage is frequently requested.",
    pricingNote: "Usually near routine pricing.",
    tips: [
      "Note landlord vs. tenant side and any settlement authority",
      "Attach the notice, affidavit or complaint, tenant's answer, and the lease",
    ],
    keywords: [
      "summary eviction hearing attorney Nevada",
      "Las Vegas eviction hearing appearance attorney",
      "Reno eviction court attorney",
    ],
    relatedCountySlugs: ["clark-county", "washoe-county"],
  },
  {
    slug: "workers-compensation",
    name: "Workers' Compensation",
    title: "Workers' Comp Hearing Attorney | Nevada Hearing & Appeals Officers",
    description:
      "Hire a workers' compensation appearance attorney in Nevada for Hearing Officer and Appeals Officer matters at the Hearings Division in Las Vegas and Carson City.",
    intro:
      "Nevada workers' compensation disputes are not heard in a court or a WCAB. They go to a Hearing Officer and then an Appeals Officer in the Department of Administration, Hearings Division, with offices in Las Vegas and Carson City. Firms use Nevada Appearances when staff counsel cannot appear.",
    whatToExpect: [
      "Match to Nevada-licensed attorneys who list workers' compensation",
      "Coverage at the Hearings Division office on your notice of hearing",
      "Hearing Officer hearings, Appeals Officer hearings, and settlement conferences",
      "Written report of outcome and next dates",
    ],
    leadTime: "48–72 hours preferred.",
    pricingNote: "Varies by Hearing Officer vs. Appeals Officer matter and complexity.",
    tips: [
      "Say whether the matter is before a Hearing Officer or an Appeals Officer",
      "Upload the notice of hearing and the determination being appealed",
    ],
    keywords: [
      "Nevada workers compensation appearance attorney",
      "Nevada appeals officer hearing attorney",
      "Las Vegas workers comp hearing coverage",
    ],
  },
  {
    slug: "probate",
    name: "Probate & Guardianship",
    title: "Probate Appearance Attorney | Nevada Court Coverage",
    description:
      "Find a probate appearance attorney in Nevada. Local counsel for probate calendars, accountings, guardianships, and trust petitions.",
    intro:
      "Probate and guardianship matters run on specialized calendars in Nevada's district courts. Out-of-area trust and estate counsel hire local appearance attorneys for routine hearings and accountings.",
    whatToExpect: [
      "Counsel familiar with probate calendar practices",
      "Appearance on petitions, accountings, and status matters",
      "Report of orders and continued dates",
    ],
    leadTime: "48–72 hours preferred.",
    pricingNote: "Typically routine to mid-tier depending on contested issues.",
    tips: [
      "Attach the petition or accounting and any objections",
      "Note whether the matter is contested or expected to be granted",
      "Include proofs of notice and publication, and say whether counsel may agree to a continuance",
    ],
    keywords: [
      "probate appearance attorney Nevada",
      "Las Vegas probate hearing coverage",
      "guardianship hearing attorney Nevada",
    ],
    faqs: [
      {
        question: "Can an appearance attorney ask for a continuance on a probate matter?",
        answer:
          "Yes, if you authorize it. Tell the attorney which issues are open, your available dates, and whether you want the earliest date or a specific one.",
      },
    ],
  },
  {
    slug: "family-court",
    name: "Family Court",
    title: "Family Court Appearance Attorney | Nevada",
    description:
      "Hire a family court appearance attorney in Nevada. Local counsel for Family Division motion hearings and case management conferences in Las Vegas and Reno.",
    intro:
      "Family law calendars in Clark and Washoe counties are busy. Nevada Appearances connects hiring firms with local family court counsel when primary counsel cannot attend.",
    whatToExpect: [
      "Attorneys who list family law among practice areas",
      "Coverage for motion hearings, case management conferences, and related hearings",
      "Careful handling of settlement discussions within your authority",
    ],
    leadTime: "48 hours preferred; shorter windows available.",
    pricingNote: "Varies widely — short status matters vs. contested motions.",
    tips: [
      "Provide settlement authority limits in writing",
      "Upload the motion, opposition, and prior orders",
    ],
    keywords: ["family court appearance attorney Nevada", "Las Vegas family court attorney coverage"],
    relatedCountySlugs: ["clark-county", "washoe-county"],
  },
  {
    slug: "civil-court",
    name: "Civil Court",
    title: "Civil Court Appearance Attorney | Nevada Coverage",
    description:
      "Hire a civil court appearance attorney in Nevada. Coverage for district court and justice court civil hearings, status checks, and motions.",
    intro:
      "Most appearance requests are civil. Whether your case is in district court or justice court, local counsel can cover the hearing while your firm stays counsel of record.",
    whatToExpect: [
      "Statewide civil appearance network",
      "Routine through trial-related coverage",
      "Transparent pricing before you post",
    ],
    leadTime: "24–72 hours depending on hearing type.",
    pricingNote: "Routine status checks are the entry price point; motions and trials cost more.",
    tips: [
      "Choose the hearing type that best matches complexity",
      "Use county pages to understand local courthouse logistics",
    ],
    keywords: ["civil court appearance attorney Nevada", "Nevada court appearance coverage"],
  },
  {
    slug: "federal-court",
    name: "Federal Court",
    title: "Federal Court Appearance Attorney Nevada | Las Vegas & Reno",
    description:
      "Hire a federal court appearance attorney for the U.S. District Court for the District of Nevada in Las Vegas or Reno, or the Bankruptcy Court.",
    intro:
      "Federal practice often requires counsel admitted in the district. Use Nevada Appearances to find attorneys available for status conferences, scheduling conferences, and motion hearings at the Lloyd D. George U.S. Courthouse in Las Vegas or the Bruce R. Thompson U.S. Courthouse in Reno.",
    whatToExpect: [
      "Attorneys who can appear in the District of Nevada",
      "Coverage for status conferences, scheduling conferences, and motions",
      "Confirmation of admission status before acceptance when required",
    ],
    leadTime: "72 hours preferred — federal calendars and admission checks need buffer.",
    pricingNote: "Often above state-court routine rates; confirm scope (local counsel vs. single appearance).",
    tips: [
      "Name the courthouse (Las Vegas or Reno)",
      "Note whether you need ongoing local counsel or a one-time appearance",
      "Federal courts follow the federal holiday calendar, not Nevada Day or Family Day",
    ],
    keywords: [
      "federal court appearance attorney Nevada",
      "District of Nevada local counsel",
      "Las Vegas federal court appearance attorney",
    ],
  },
  {
    slug: "debtor-examination",
    name: "Judgment Debtor Examination",
    title: "Judgment Debtor Examination Attorney | Nevada",
    description:
      "Hire an appearance attorney for Nevada judgment debtor examinations and related enforcement hearings.",
    intro:
      "Judgment debtor examinations are practical, calendar-driven appearances. Collections and creditors' rights firms hire local counsel to conduct or cover debtor exams.",
    whatToExpect: [
      "Counsel prepared to examine or appear as instructed",
      "Report of testimony highlights and any orders",
    ],
    leadTime: "48 hours preferred.",
    pricingNote: "Usually mid-range depending on whether counsel examines or just appears.",
    tips: [
      "Attach the judgment, writ information, and exam order",
      "Provide a question outline if counsel will examine",
    ],
    keywords: ["judgment debtor examination attorney Nevada", "debtor exam appearance attorney Las Vegas"],
  },
  {
    slug: "settlement-conference",
    name: "Settlement Conference",
    title: "Settlement Conference Appearance Attorney | Nevada",
    description:
      "Hire a settlement conference appearance attorney in Nevada. Local counsel for court settlement conferences with defined authority.",
    intro:
      "Settlement conferences need someone on the ground with clear authority. Firms use appearance counsel when lead counsel cannot attend — with settlement parameters documented in advance.",
    whatToExpect: [
      "Counsel briefed on liability, damages, and authority bands",
      "Good-faith participation within your written limits",
      "Immediate report of demands, offers, and outcome",
    ],
    leadTime: "72 hours preferred so counsel can review the materials.",
    pricingNote: "Often above routine status check pricing.",
    tips: [
      "Put settlement authority in writing with hard caps",
      "Identify a client contact available by phone during the conference",
    ],
    keywords: ["settlement conference appearance attorney Nevada"],
  },
  {
    slug: "deposition",
    name: "Deposition",
    title: "Deposition Coverage Attorney | Hire Local Counsel in Nevada",
    description:
      "Hire a deposition coverage attorney in Nevada. In-person or remote deposition counsel billed hourly with clear hour estimates.",
    intro:
      "Need an attorney to cover a deposition? Nevada Appearances matches firms with local counsel for defending, attending, or covering depositions — in person or remote — with transparent hourly pricing.",
    whatToExpect: [
      "Hourly pricing with an hour estimate you control",
      "In-person or remote coverage options",
      "Post-deposition summary of key testimony and exhibits",
    ],
    leadTime: "48–72 hours preferred for in-person; remote can be faster to staff.",
    pricingNote:
      "Hourly by experience tier (new, mid-level, experienced). See deposition coverage and pricing pages.",
    tips: [
      "Set realistic hours including travel and breaks",
      "Upload the notice, prior transcripts, and outline",
    ],
    keywords: ["deposition coverage attorney Nevada", "Las Vegas deposition attorney", "attorney to cover deposition"],
  },
  {
    slug: "motion-to-dismiss",
    name: "Motion to Dismiss",
    title: "Motion to Dismiss Appearance Attorney | Nevada (NRCP 12(b))",
    description:
      "Hire an appearance attorney for a Nevada motion to dismiss hearing — argue, submit, or continue per your instructions.",
    intro:
      "Nevada uses motions to dismiss under NRCP 12(b) where California uses demurrers. Out-of-area counsel hire local appearance attorneys to argue or submit while staying counsel of record.",
    whatToExpect: [
      "Attorney reviews the motion, opposition, and reply",
      "Argue or submit per your written instructions",
      "Report of the ruling and next deadlines",
    ],
    leadTime: "72 hours preferred for argued motions.",
    pricingNote: "Priced as law & motion.",
    tips: ["Attach all briefing", "State argue vs. submit and any fallback positions"],
    keywords: ["motion to dismiss appearance attorney Nevada", "NRCP 12(b) hearing coverage"],
  },
  {
    slug: "summary-judgment",
    name: "Summary Judgment",
    title: "Summary Judgment Appearance Attorney | Nevada",
    description:
      "Hire a summary judgment appearance attorney in Nevada. Local counsel for summary judgment hearings with clear argue-or-submit instructions.",
    intro:
      "Summary judgment hearings are high-stakes. Firms use Nevada Appearances when local counsel must appear while lead counsel stays available by phone.",
    whatToExpect: [
      "Counsel reviews the motion, opposition, and reply",
      "Argue key points or submit within your authority",
      "Written report of the ruling",
    ],
    leadTime: "5–7 days preferred for argued motions.",
    pricingNote: "Premium law & motion pricing.",
    tips: [
      "Provide a short oral-argument outline and hard limits",
      "Identify a partner reachable by phone during argument",
    ],
    keywords: ["summary judgment appearance attorney Nevada"],
  },
  {
    slug: "discovery-commissioner",
    name: "Discovery Commissioner Hearing",
    title: "Discovery Commissioner Hearing Attorney | Las Vegas & Reno",
    description:
      "Hire an appearance attorney for Discovery Commissioner hearings on motions to compel, protective orders, and sanctions in Nevada district courts.",
    intro:
      "In Clark and Washoe counties, many civil discovery disputes are heard first by a Discovery Commissioner, whose report and recommendation then goes to the district judge. Hiring firms place local counsel with clear positions on each issue.",
    whatToExpect: [
      "Review of the motion and the meet-and-confer record",
      "Appearance consistent with your written discovery strategy",
      "Report of the recommendation, deadlines, and any sanctions",
    ],
    leadTime: "48–72 hours preferred.",
    pricingNote: "Typically law & motion pricing.",
    tips: [
      "Summarize the open issues in a one-page instruction memo",
      "Note any issues resolved before the hearing",
    ],
    keywords: ["Discovery Commissioner hearing attorney", "Las Vegas discovery motion appearance attorney"],
    relatedCountySlugs: ["clark-county", "washoe-county"],
  },
  {
    slug: "default-prove-up",
    name: "Default Prove-Up",
    title: "Default Prove-Up Appearance Attorney | Nevada",
    description:
      "Hire a default prove-up appearance attorney in Nevada. Local counsel for default judgment prove-up hearings.",
    intro:
      "Default prove-ups are calendar-driven appearances. Creditors' rights and litigation firms hire local counsel to present evidence and proposed judgments when the court requires a hearing.",
    whatToExpect: [
      "Counsel prepared on damages, interest, and the proposed judgment",
      "Appearance and presentation of any required evidence",
      "Report of judgment entered or issues noted by the court",
    ],
    leadTime: "48 hours preferred.",
    pricingNote: "Often near routine to mid-tier.",
    tips: [
      "Attach the application, supporting declarations, and proposed judgment",
      "Confirm whether live or Zoom testimony is expected",
    ],
    keywords: ["default prove-up appearance attorney Nevada"],
  },
  {
    slug: "arbitration-hearing",
    name: "Arbitration & Short Trial",
    title: "Court-Annexed Arbitration & Short Trial Attorney | Nevada",
    description:
      "Hire an appearance attorney for Nevada court-annexed arbitration and short trial program matters.",
    intro:
      "Nevada's court-annexed arbitration and short trial programs move smaller civil cases through faster tracks. Firms use Nevada Appearances to place counsel with clear authority and case materials.",
    whatToExpect: [
      "Counsel briefed on claims, defenses, and settlement parameters",
      "Appearance within your written authority",
      "Written summary of outcome and next steps",
    ],
    leadTime: "72 hours preferred for contested hearings.",
    pricingNote: "Varies by duration and complexity.",
    tips: [
      "Say whether the matter is in arbitration or the short trial program",
      "Provide authority bands and key exhibits in advance",
    ],
    keywords: ["court annexed arbitration attorney Nevada", "Nevada short trial attorney"],
  },
];

export function getHearingBySlug(slug: string): HearingSeoPage | undefined {
  return HEARING_SEO_PAGES.find((h) => h.slug === slug);
}

export function getAllHearingSlugs(): string[] {
  return HEARING_SEO_PAGES.map((h) => h.slug);
}
