# Nevada Appearances — setup and launch checklist

This codebase is a standalone Nevada copy of California Appearances. Nothing in
it points at a California service: every Firebase, Stripe, PostHog, GA4,
Twilio, and Apple identifier is either a Nevada placeholder or empty. Nothing
has been created, deployed, or connected yet.

Work through the sections in order. Items marked **Owner decision** need your
call before launch.

---

## 0. Move the code to its own repository

The Nevada copy currently lives on the `nevada-appearances` branch of
`jonroven1/california-appearances` (draft PR titled "DO NOT MERGE – Nevada
fork seed"). **Do not merge that PR.**

1. Create a private GitHub repo `jonroven1/nevada-appearances` (empty, no README).
2. Import the branch as a single fresh commit, so California's git history
   (old config IDs, past support notes) does not come along:

   ```bash
   git clone --branch nevada-appearances https://github.com/jonroven1/california-appearances.git nevada-appearances
   cd nevada-appearances
   git checkout --orphan main
   git commit -m "Nevada Appearances: initial import from California Appearances"
   git remote set-url origin https://github.com/jonroven1/nevada-appearances.git
   git push -u origin main
   ```

   (To keep the full history instead, push `nevada-appearances:main` directly.)

3. Close the draft PR in `california-appearances` without merging and delete the
   `nevada-appearances` branch there.

The iOS GitHub Actions workflows only run when the repository is
`jonroven1/nevada-appearances`, so they never use California's secrets.

---

## 1. Domain, DNS, and email

| Item | Value / action |
| --- | --- |
| Domain | `nevadaappearances.com` (apex is canonical; `www` 301-redirects to apex in `next.config.ts` once `www` is attached to App Hosting) |
| App Hosting custom domain | Add `nevadaappearances.com` and `www.nevadaappearances.com` to the App Hosting backend and create the A/TXT records it shows |
| Microsoft 365 mailbox | Create `info@nevadaappearances.com` (public contact, ops notices, support replies). Add the M365 domain records: MX, `autodiscover` CNAME, SPF TXT (`include:spf.protection.outlook.com`), and the two DKIM CNAMEs (`selector1`/`selector2`), then enable DKIM |
| Resend (transactional email) | Add `nevadaappearances.com` (or a `send.` subdomain) in Resend, create its DKIM/SPF/return-path records, and create an API key → `RESEND_API_KEY`. Sender is `EMAIL_FROM="Nevada Appearances <alerts@nevadaappearances.com>"` |
| SPF | One SPF TXT record only — merge M365 and Resend includes into it |
| DMARC | `_dmarc` TXT, start with `v=DMARC1; p=none; rua=mailto:info@nevadaappearances.com` and tighten later |
| HSTS | `next.config.ts` sends HSTS without `includeSubDomains`; add it only after every subdomain serves HTTPS |

---

## 2. Firebase (project id `nevada-appearances`)

Status as of 2026-12-08:

| Item | Status |
| --- | --- |
| Project `nevada-appearances` (project number `894170704243`) | ✅ Created |
| Firestore `(default)`, Native mode, Standard edition, region **`us-west4` (Las Vegas)** | ✅ Created |
| Web app (app id `1:894170704243:web:e2ead464aa6f7df623bd06`) | ✅ Registered — config not yet copied into env/App Hosting secrets |
| Blaze billing | ⏳ Pending (needed for Storage, App Hosting, and Cloud Scheduler) |
| Everything else in this section | ⏳ Not started |

1. ✅ Create the Firebase / Google Cloud project with id **`nevada-appearances`**
   (`.firebaserc` already points there). ⏳ Upgrade to **Blaze** — still pending.
2. ✅ **Firestore** `(default)` database created in **`us-west4` (Las Vegas)**
   (California uses `us-west2`). The region is permanent. Nothing in this repo
   hard-codes a region: there are no Cloud Functions, and `apphosting.yaml` /
   `firebase.json` don't set one. Region choices that still come up later
   (flagged, not changed here):
   - **App Hosting backend** region is picked when the backend is created
     (§2.7). Choose the supported region closest to `us-west4`; if `us-west4`
     isn't offered, expect a little extra server→Firestore latency.
   - **Default Cloud Storage bucket** location is picked at Storage "Get
     Started" (§2.4). `us-west4` keeps uploads next to Firestore; it is also
     permanent.
   - **Cloud Scheduler** jobs (§2.8) can run in any region; `us-west4` is fine.
3. **Authentication**: enable Email/Password, Google, and Apple (for the iOS
   app). Add `nevadaappearances.com` to authorized domains. The Google
   consent-screen brand is "Nevada Appearances" (`firebase.json`; support email
   is currently `jonroven@gmail.com` — change it once the M365 mailbox exists
   if you prefer).
4. **Storage**: click Get Started (Blaze required; pick the bucket location,
   see step 2).
5. ✅ **Web app** registered (`1:894170704243:web:e2ead464aa6f7df623bd06` →
   `NEXT_PUBLIC_FIREBASE_APP_ID`; `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` is
   the project number `894170704243`). ⏳ Copy the rest of its config into the
   `NEXT_PUBLIC_FIREBASE_*` values. Create a service account key for the Admin SDK →
   `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`.
6. Deploy rules and indexes:

   ```bash
   npx -y firebase-tools@latest deploy --only firestore,storage,auth --project nevada-appearances
   ```

   Allow the Storage → Firestore cross-service permission prompt (appearance
   report rules use it).
7. **App Hosting backend** `nevada-appearances` (matches `firebase.json`),
   connected to `jonroven1/nevada-appearances`, live branch `main`. Create
   every secret referenced in `apphosting.yaml` (`firebase apphosting:secrets:set NAME`
   and `grantaccess … --backend nevada-appearances`). `ADMIN_ALERT_PHONE` is
   commented out until you create it.
8. **Cloud Scheduler** (both `POST` with `Authorization: Bearer $CRON_SECRET`):
   - `https://nevadaappearances.com/api/cron/expire-requests` every 15 minutes
   - `https://nevadaappearances.com/api/cron/release-payouts` hourly

   There is **no** auto-verify cron in the Nevada copy (California's
   `/api/cron/auto-verify-attorneys` was removed).
9. **Cloud Messaging**: upload the APNs auth key (see §8).
10. Make yourself platform admin after first sign-in:
    `node scripts/grantPlatformAdmin.js <your email>` (with Admin SDK env set).
    `ADMIN_EMAILS` / `NEXT_PUBLIC_ADMIN_EMAILS` default to `jonroven@gmail.com`.

The California Cloud Function that rendered CalBar PDFs (`functions/`,
`CALBAR_PDF_FUNCTION_*`) was removed; nothing replaces it.

---

## 3. Stripe (separate Nevada account)

Use a **new Stripe account** (or a new account under your Stripe organization)
for Nevada — do not reuse the California account, so payouts, disputes,
statement descriptors, and Connect onboarding stay separate.

1. Enable **Connect** (platform; connected accounts onboard through embedded
   components, same as California). Set platform branding to Nevada
   Appearances and the statement descriptor (e.g. `NEVADA APPEARANCES`).
2. Keys → `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`.
3. Webhook endpoints, both to `https://nevadaappearances.com/api/stripe/webhook`:
   - **Platform** endpoint → `STRIPE_WEBHOOK_SECRET`: `setup_intent.succeeded`,
     `payment_method.detached`, `payment_intent.succeeded`,
     `payment_intent.payment_failed`
   - **Connect** endpoint (events on connected accounts) →
     `STRIPE_CONNECT_WEBHOOK_SECRET`: `account.updated`, `capability.updated`
4. Local dev: `stripe listen --forward-to localhost:3001/api/stripe/webhook`
   and put the CLI's `whsec_…` in `.env.local` only.

---

## 4. Twilio (SMS job alerts and owner alerts)

1. Create a **new Messaging Service** for Nevada with a new toll-free number
   (or 10DLC campaign). Do not reuse California's sender — the message bodies
   and opt-in proof are brand-specific.
2. Toll-free verification: use `https://nevadaappearances.com/sms` and the
   opt-in screenshot `https://nevadaappearances.com/sms-optin-screenshot.png`
   (re-captured from the Nevada `/sms/optin-preview` page).
3. Inbound webhook (STOP/HELP/START): `POST https://nevadaappearances.com/api/twilio/inbound`.
4. Env: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID`
   (or `TWILIO_FROM_NUMBER`), and `ADMIN_ALERT_PHONE` (your cell, for new
   attorney signup alerts).

---

## 5. Analytics and search

| Service | Action | Value |
| --- | --- | --- |
| PostHog | Create a new project for nevadaappearances.com | `NEXT_PUBLIC_POSTHOG_KEY` (set in `apphosting.yaml`; empty = disabled). Host defaults to `https://us.i.posthog.com`; set `NEXT_PUBLIC_POSTHOG_HOST` if you add a managed reverse proxy |
| GA4 | Create a new property + web data stream | `NEXT_PUBLIC_GA_MEASUREMENT_ID` in `apphosting.yaml` (empty = disabled) |
| Google Search Console | Add the `nevadaappearances.com` domain property (DNS TXT), submit `https://nevadaappearances.com/sitemap.xml` | California's HTML verification file was removed |
| reCAPTCHA v2 | New site key for `nevadaappearances.com` + `localhost` | `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY` |

---

## 6. State Bar of Nevada verification (how it works now)

California auto-approved attorneys by scraping the CalBar licensee page. The
Nevada copy **does not auto-approve anyone**. Every attorney is reviewed by an
admin:

1. Signup format-checks the bar number (digits only) and queues the attorney
   (`attorney_signup_review/{uid}`), writes an audit entry, and texts
   `ADMIN_ALERT_PHONE`.
2. In `/admin#attorney-verification`, click **Open State Bar of Nevada
   directory** (opens `https://nvbar.org/for-the-public/find-a-lawyer/?usearch=<bar #>`).
   Confirm the name, "ATTORNEY Active" status, and Disciplinary Actions; print
   the result to PDF and upload it.
3. Approve needs the PDF, status "Active", and the confirmation checkbox.

**Why manual:** research on 2026-12-08 found the State Bar of Nevada's Find a
Lawyer page calls a public JSON API
(`https://app.nvbar.org/api/public/members/search?search=…&page=1&pageSize=…`)
whose CORS policy only allows `nvbar.org`. It returned zero results for every
query tried — including from a real browser on nvbar.org itself — so it is not
reliable yet. The older member system (`members.nvbar.org`) requires a login.
If the API starts returning results, an automated pre-check could be added
behind the same manual approval.

**Owner decision:** approval SLA you want to promise (copy currently says
"usually within one business day").

---

## 7. Content to review

- **Courts and addresses**: `src/lib/courthouses.ts`, `federal-courthouses.ts`,
  `bankruptcy-courthouses.ts`, `wc-hearing-offices.ts` (verified Dec 2026 from
  the Nevada Judicial Directory, nvcourts.gov, court and county sites, D. Nev.
  LR IA 1-6, and hearings.nv.gov). Some rural courts publish only a P.O. box;
  the county courthouse street address is used.
- **Workers' comp office mapping**: Clark, Nye, Lincoln, and Esmeralda are
  routed to the Las Vegas Hearings Division and every other county to Carson
  City. The Hearings Division does not publish a county map; confirm.
- **Hearing types** (`HEARING_TYPE_GROUPS` in `src/lib/constants.ts`) and the
  SEO hearing pages — have a Nevada litigator skim the terminology.
- **County pricing multipliers** (`src/lib/pricing.ts`: Clark 1.10, Washoe 1.05,
  others 1.00) and the fee ranges quoted in marketing copy.
- **Courtroom directory**: Clark and Washoe have remote-appearance pages; the
  other counties are listed as "link usually on hearing notice". No in-depth
  courthouse guides exist yet (`COURTHOUSE_PROFILES` is empty) — add them only
  with facts verified against each court's own site.
- **Court holidays**: `src/lib/court-holidays.ts` (NRS 236.015). Federal courts
  in Nevada follow the federal calendar instead.

---

## 8. Apple / iOS app

1. Apple Developer: register App ID **`com.nevadaappearances.app`** with Push
   Notifications and Sign in with Apple. Team ID in the project and workflow is
   `9T9354WM82` (same team as California) — **owner decision** if Nevada
   should ship under a different team/entity.
2. App Store Connect: create the app record "Nevada Appearances" (needs a
   unique name, privacy policy URL `https://nevadaappearances.com/privacy`,
   support URL `https://nevadaappearances.com/contact`). Note the numeric
   Apple app id for later App Store links.
3. APNs auth key → upload to Firebase Cloud Messaging (Key ID + Team ID).
4. Firebase: add iOS app `com.nevadaappearances.app`, enable Google sign-in,
   download `GoogleService-Info.plist`. Do not commit it.
5. Replace both `REPLACE-WITH-NEVADA-REVERSED-CLIENT-ID` placeholders in
   `ios/App/App/Info.plist` (`GIDClientID` and the `CFBundleURLSchemes` entry)
   with the plist's `CLIENT_ID` / `REVERSED_CLIENT_ID`, and update the two
   constants in `scripts/ios-native-auth-checks.test.mjs`.
6. GitHub Actions secrets in `jonroven1/nevada-appearances`: `ASC_KEY_ID`,
   `ASC_ISSUER_ID`, `ASC_KEY_P8_BASE64`, `GOOGLE_SERVICE_INFO_PLIST_BASE64`.
7. New app icon and splash (Nevada outline) are in `ios/App/App/Assets.xcassets`.

---

## 9. Environment variables

Local: copy `.env.local.example` to `.env.local`. Production: App Hosting
secrets/values in `apphosting.yaml`.

| Variable | Source |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_MESSAGING_SENDER_ID`, `_APP_ID` | Firebase web app (§2) |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Firebase service account (§2) |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CONNECT_WEBHOOK_SECRET` | Stripe (§3) |
| `NEXT_PUBLIC_APP_URL` | `https://nevadaappearances.com` |
| `NEXT_PUBLIC_SITE_URL` | optional; defaults to `https://nevadaappearances.com` |
| `NEXT_PUBLIC_PLATFORM_FEE_CENTS` | `1999` (pending confirmation, §10) |
| `CRON_SECRET` | random string; same value in Cloud Scheduler headers |
| `RESEND_API_KEY`, `EMAIL_FROM` | Resend (§1) |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID` / `TWILIO_FROM_NUMBER`, `ADMIN_ALERT_PHONE` | Twilio (§4) |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY` | reCAPTCHA (§5) |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | GA4 (§5) |
| `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`, `NEXT_PUBLIC_POSTHOG_UI_HOST` | PostHog (§5) |
| `ADMIN_EMAILS`, `NEXT_PUBLIC_ADMIN_EMAILS`, `ADMIN_UIDS`, `NEXT_PUBLIC_INTERNAL_EMAILS` | platform admins / internal users |

---

## 10. Owner decisions before launch

**Business terms — copied unchanged from California, pending your confirmation**
(Terms §4, `src/lib/constants.ts`, `src/lib/card-processing.ts`,
`src/lib/cancellation-policy.ts`, `src/lib/payout-gating.ts`):

- $19.99 flat matched booking fee charged to the hiring firm on accept.
- Card processing passed through to the firm (~2.9% + $0.30 on appearance fee
  + booking fee).
- Attorney fee held until the attorney files the appearance report; firm has a
  48-hour review window, then automatic release; no report after 72 hours →
  admin review.
- Late-cancellation tiers: full refund within 2 hours of acceptance (if the
  hearing is >24h away) or >48h before; 25% to the attorney at 24–48h; 50% at
  <24h; booking fee kept on late cancellations.
- Dispute timelines (attorney response in 2–3 business days; decision within
  10 business days; refunds initiated within 2 business days).

**Legal / entity**

- Operating entity named in Terms and Privacy: `OPERATOR_NAME` in
  `src/lib/constants.ts` is "Nevada Appearances" (chosen by the owner).
  Register that name with the Nevada Secretary of State / obtain a state
  business license if required.
- Terms now choose **Nevada law**, AAA arbitration seated in **Clark County,
  Nevada**, and Clark County courts for non-arbitrable claims. Confirm.
- Privacy Policy follows NRS 603A.340 (online privacy notice) and 603A.345
  (verified do-not-sell requests, 60-day response); CCPA-specific language was
  removed. It also commits to emailing account holders before material policy
  changes. Confirm.
- Have Nevada counsel confirm the marketplace is not a lawyer referral service
  under Nevada's rules and that no advertising-filing obligations apply to the
  platform's attorney-facing marketing.
- Set the "Last updated" / effective dates on Terms and Privacy at launch.

**Product / ops**

- ~~Firestore region~~ — decided: `us-west4` (Las Vegas), database created.
- Blaze billing on `nevada-appearances` (§2) — pending.
- Apple team (§8), approval SLA (§6), county pricing
  multipliers (§7), workers' comp county→office mapping (§7).
- Whether to keep `jonroven@gmail.com` as the hard-coded fallback platform
  admin (`src/lib/admin.ts`, `src/lib/admin-client.ts`, `storage.rules`).
