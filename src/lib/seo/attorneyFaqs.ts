export const ATTORNEY_JOBS_FAQS = [
  {
    question: "How do Nevada appearance attorney jobs work on this platform?",
    answer:
      "Hiring firms post a court appearance or deposition request with a fee. Nevada-licensed attorneys who cover those counties review the offered rate and accept only the assignments they want. First attorney to accept gets the job. You keep 100% of the posted fee — the hiring firm pays a separate flat booking fee. Nevada Appearances is a marketplace, not a lawyer referral service.",
  },
  {
    question: "Is it free to join as a freelance or per diem attorney?",
    answer:
      "Yes. Creating an appearance attorney account is free. There is no subscription and no minimum commitment. You choose which assignments to accept.",
  },
  {
    question: "Do I keep 100% of the posted appearance fee?",
    answer:
      "Yes. The hiring firm sets the attorney fee and pays a separate flat matched booking fee on top. Nothing is taken from your posted fee. The firm pays when you accept, and your fee releases through Stripe after you appear and submit your appearance report.",
  },
  {
    question: "How much do appearance attorney assignments pay in Nevada?",
    answer:
      "Court appearances typically use flat fees that vary by county, hearing type, and lead time — often about $125–275+ for routine and law-and-motion work. Depositions are usually hourly. You see the exact offered rate before accepting. See our Nevada appearance attorney rate guide for planning ranges.",
  },
  {
    question: "When do appearance attorneys get paid?",
    answer:
      "Connect Stripe when you accept your first job (bank + tax ID for 1099s). The firm is charged when you accept and the fee is held on the platform. After you appear and submit your appearance report (outcome, next hearing date, notes), it is released to you through Stripe Connect automatically 48 hours later, unless the firm flags a no-show or dispute for admin review. You are not asked for payout setup at signup.",
  },
  {
    question: "Do I need an active State Bar of Nevada license?",
    answer:
      "Yes. You must have an active State Bar of Nevada number in good standing. Your profile should list the counties and practice areas where you want notifications. Every attorney is checked against State Bar records before approval.",
  },
  {
    question: "Can I take remote appearance and deposition coverage?",
    answer:
      "Yes. You can set separate counties for in-person and remote notifications, then accept remote court appearances or remote depositions that fit your schedule.",
  },
  {
    question: "Can I see open appearance jobs before I sign up?",
    answer:
      "Yes. The appearance attorney jobs page lists live open requests by courthouse and fee (without case or firm names). Sign up free to accept a job and get county alerts when new work posts.",
  },
] as const;

export const PER_DIEM_FAQS = [
  {
    question: "What is a per diem attorney in Nevada?",
    answer:
      "A per diem attorney — also called an appearance attorney or freelance counsel — covers a specific hearing, deposition, or calendar for another lawyer or firm, usually for a flat fee or hourly rate.",
  },
  {
    question: "How do I find per diem attorney jobs in Nevada?",
    answer:
      "Join Nevada Appearances, add your Bar number and coverage counties, then receive matching court and deposition assignments. Review the offered rate and accept only the work you want.",
  },
  {
    question: "How much do per diem attorney jobs pay in Nevada?",
    answer:
      "Hiring firms set the fee on each request. Routine court appearances are guided at around $125–200 flat and law & motion around $175–275+, with Las Vegas at the top of the range; depositions are usually hourly. You keep 100% of the posted fee — the firm pays a separate booking fee.",
  },
  {
    question: "Do per diem attorneys need malpractice coverage?",
    answer:
      "Many firms expect appearance counsel to maintain professional liability coverage. Confirm coverage expectations with the hiring firm on each assignment and keep your own policy current.",
  },
] as const;

export const FREELANCE_ATTORNEY_FAQS = [
  {
    question: "Can freelance attorneys make money with court appearances in Nevada?",
    answer:
      "Yes. Many Nevada-licensed attorneys use appearance work to fill open calendar time, build courtroom experience, or create flexible income. Assignments include status checks, law and motion, emergency hearings, eviction calendars, and depositions.",
  },
  {
    question: "How is freelance appearance work scheduled?",
    answer:
      "You control availability. Set the counties you cover, get notified of matching jobs, and accept only the dates and courts that fit your day.",
  },
  {
    question: "Is freelance attorney side work allowed while employed elsewhere?",
    answer:
      "It depends on your employment agreement, conflicts rules, and firm policy. Always screen for conflicts and follow Nevada ethics rules before accepting any outside appearance.",
  },
] as const;
