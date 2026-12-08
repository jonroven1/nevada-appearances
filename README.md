# Nevada Appearances

Nevada's appearance attorney marketplace (nevadaappearances.com) — built with
Next.js, Firebase, and Stripe. This is a standalone Nevada copy of the
California Appearances codebase; it shares no Firebase project, Stripe account,
or other service with California.

**Before anything runs in production, work through [SETUP.md](./SETUP.md)** —
it lists every account, key, and owner decision still needed.

**Only pay if you get matched.**

## Stack

- **Next.js 16** — App Router, TypeScript, Tailwind CSS
- **Firebase Auth** — Email/password + Google sign-in
- **Cloud Firestore** — User profiles, attorney profiles, appearance requests
- **Stripe** — Payment method setup for firms; charge on attorney accept

## Getting started

### 1. Firebase project

Project id **`nevada-appearances`** (not created yet — see SETUP.md). Once it
exists:

```bash
npx -y firebase-tools@latest login
npx -y firebase-tools@latest use nevada-appearances
```

**Storage (file attachments)** requires the Blaze plan. Enable billing on the
project, open Storage in the console and click **Get Started**, then deploy
storage rules:

```bash
npx -y firebase-tools@latest deploy --only storage
```

### 2. Environment variables

Copy `.env.local.example` to `.env.local` and fill in:

- Firebase client config (from Firebase Console → Project settings)
- Firebase Admin service account (`FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`)
- Stripe keys from [dashboard.stripe.com](https://dashboard.stripe.com)

### 3. Stripe webhook (local dev)

One-time: `stripe login` (links the CLI to the same Stripe account/sandbox as your keys).

```bash
stripe listen --forward-to localhost:3001/api/stripe/webhook
```

`stripe listen` prints its own signing secret (`whsec_…`). Put **that** value in
`STRIPE_WEBHOOK_SECRET` in `.env.local`. It is local-only and differs from the
production webhook secret in App Hosting — never copy the CLI secret into App
Hosting, and never use the production `whsec` locally (signature checks fail).
The CLI secret is stable per Stripe account, so you set it once.

### 4. Run locally

```bash
npm install
npm run dev:all
```

`dev:all` starts the Next.js app and Stripe webhook listener together.

Or run separately in two terminals:

```bash
npm run dev
npm run dev:stripe
```

Open [http://localhost:3001](http://localhost:3001).

Use Stripe **test** keys in `.env.local` until the Nevada Stripe account is
ready for live mode (SETUP.md).

Production webhook: `https://nevadaappearances.com/api/stripe/webhook` (signing secret = `STRIPE_WEBHOOK_SECRET`).

### Matched booking fee + card processing

`NEXT_PUBLIC_PLATFORM_FEE_CENTS` (default `1999` = $19.99) is a **flat** fee on
every matched job — same amount regardless of appearance type or budget.

**Card processing** is a separate pass-through of Stripe's standard US card fee
(~2.9% + $0.30 on appearance + matched booking fee), charged on every card
payment so the platform covers Stripe's cost. It is labeled “Card processing” in
checkout and receipts. The firm is charged on the **platform** (separate charge
and transfer, no `transfer_data` / `application_fee_amount`); the platform keeps
the booking fee + card processing, and the later attorney transfer is the
appearance budget only.

### Attorney payout gating (appearance report)

The attorney's fee is held on the platform balance until the appearance is done
and reported. `payoutStatus` on `appearance_requests`:

`held` (charged at accept) → `report_submitted` (attorney filed the appearance
report after the hearing start time) → `approved` → `released` (Stripe transfer
created). Frozen states, decided only by an admin on `/admin` (release, **full**
refund, or dismiss — never automatic):

- `disputed` — the firm (or an admin) flagged a no-show / dispute. The firm's
  window is 48h from the later of the hearing time or the report submission
  (open any time after the hearing while no report exists).
- `admin_review` — no report 72h after the hearing.

Rules (fixed in `src/lib/payout-gating.ts`, mirrored in Terms §4.1/4.5/4.6):

- Release paths: firm **Approve & release**, admin release, or automatic 48h
  after the report (`payoutEligibleAt`) if unflagged, via the cron below.
- Report reminders to the attorney at 24h and 72h after the hearing; at 72h with
  no report the booking moves to `admin_review` and ops is emailed. Tracked by
  `reportReminder24hSentAt` / `reportReminder72hSentAt` / `reportOverdueEscalatedAt`
  (claimed in a transaction, so each happens once; a 24h reminder that is
  already stale when the 72h one is due is skipped, not sent late).
- Admin refunds from the payout review queue are full refunds of the firm's
  charge; partial refunds happen only through the late-cancellation tiers below.
- Every path goes through `releaseAttorneyPayout` → `evaluatePayoutRelease`
  (`src/lib/payout-gating.ts`). A Firestore transaction claims the release, the
  PaymentIntent and transfer share `transfer_group = appearance_<requestId>`,
  existing transfers in that group are reused, and the create call uses the
  idempotency key `release-payout-<requestId>`, so a payout cannot release twice.
- `POST /api/cron/release-payouts` (`Authorization: Bearer $CRON_SECRET`), run
  **hourly** from Cloud Scheduler: auto-releases reports whose 48h window ended,
  retries approved payouts waiting on Connect, and sends report reminders /
  escalations. It never refunds and never selects `disputed` / `admin_review`
  bookings. Uses the `payoutStatus + payoutEligibleAt` and
  `payoutStatus + hearingDate` indexes.
- Report attachments live in Storage under `appearance-reports/{requestId}/{attorneyId}/`
  (cross-service rules — allow the Storage → Firestore permission prompt on deploy).

### Firm cancellation of a matched booking (Terms §4.3)

Tiers come from `computeCancellationQuote` (`src/lib/cancellation-policy.ts`) and
apply to court appearances and depositions alike, measured from the time the
cancellation is received to the hearing/deposition start:

| When | Firm refund | Attorney |
| --- | --- | --- |
| Within 2h of acceptance, start >24h away | everything | nothing |
| More than 48h before | everything | nothing |
| 24–48h before | total − booking fee − 25% − card processing on those two | 25% of the fee |
| Under 24h before | total − booking fee − 50% − card processing on those two | 50% of the fee |

Bookings accepted before `LATE_CANCEL_POLICY_EFFECTIVE_AT_MS` keep the old
full-refund rule; admins can override to a full refund from `/admin`.
`GET /api/requests/:id/cancel` returns the quote; `POST` (with `expectedTier`)
writes `appearance_requests.cancellation` (`pending` → `completed`), issues one
partial refund (idempotency key `matched-cancel-refund-<id>`, metadata
`requestId`/`tier`/`attorneyShare`), then sets the earning to the share with
`lateCancel: true` and releases it through `releaseAttorneyPayout`
(trigger `late_cancel`, no report needed). If the attorney's Connect payouts
aren't ready the share waits as `pending_payout` and the webhook/cron flush it.
Notices (`notifyMatchedCancel`) read the `cancellation` record.

### Expiring requests (cron)

`POST /api/cron/expire-requests` marks open requests past `expiresAt` as expired
(also expired lazily on view/accept). It requires `Authorization: Bearer $CRON_SECRET`
and uses the `status + expiresAt` Firestore index. In production, Cloud Scheduler
calls it every 15 minutes; `CRON_SECRET` is an App Hosting secret.

### Attorney verification (manual, State Bar of Nevada)

There is no reliable automated State Bar of Nevada lookup (see SETUP.md for the
research), so **every appearance attorney is approved by hand**:

1. When an attorney finishes onboarding, `/api/bar/verify` format-checks the bar
   number and calls `flagAttorneyForManualReview`
   (`src/lib/attorney-signup-review.ts`). That writes
   `attorney_signup_review/{uid}` (Admin SDK only), a `verification_audit`
   entry, and texts the owner. It never approves anyone.
2. In `/admin#attorney-verification` the admin opens the State Bar of Nevada
   "Find a Lawyer" search pre-filled with the bar number (`nvBarLookupUrl`),
   checks the name, "ATTORNEY Active" status, and Disciplinary Actions, prints
   the result to PDF, and uploads it.
3. Approve requires a PDF on file, status "Active", and the admin's
   confirmation checkbox (`confirmedBarRecord: true` on
   `/api/admin/attorneys/[uid]/verify`). Approval goes through `approveAttorney`
   (`src/lib/attorney-approval.ts`), which sends the approval email and the
   open-jobs email/SMS.

**Owner text alerts:** set `ADMIN_ALERT_PHONE` (US number, comma-separate
several) to get an SMS through Twilio when an attorney signs up. Each text
includes name, counties, bar #, and a link to `/admin#attorney-verification`.
If the variable is unset, alerts are skipped. Requires the Twilio sender
(`TWILIO_MESSAGING_SERVICE_SID` or `TWILIO_FROM_NUMBER`) to be configured.

**Court holidays:** `src/lib/court-holidays.ts` computes Nevada judicial
holidays (NRS 236.015, including Nevada Day and Family Day). The request form
warns when a state-court or workers' comp hearing is set on one.

**Hearing times** are entered and shown in Pacific Time: the request form
reads its `datetime-local` value as `America/Los_Angeles`
(`parsePacificDateTimeLocal`), and every email/SMS/push formats with
`formatDate` (`… 8:30 AM PT`).

### 5. Deploy Firestore rules & indexes

```bash
npx -y firebase-tools@latest deploy --only firestore,storage,auth
```

### 6. Deploy to Firebase App Hosting

### 7. iOS app (Capacitor shell → TestFlight)

The native app lives in `ios/` + `capacitor.config.ts` and loads
`https://nevadaappearances.com/login`. New open jobs also trigger FCM
pushes to approved attorneys (see `src/lib/push.ts`).

Before the first cloud build (`.github/workflows/ios-testflight.yml`):

1. Create an **App Store Connect API key** with the **Admin** role (cloud
   signing needs Admin, not App Manager). Add these GitHub Actions secrets:
   - `ASC_KEY_ID`
   - `ASC_ISSUER_ID`
   - `ASC_KEY_P8_BASE64` (base64 of the `AuthKey_XXXX.p8` file)
2. In Apple Developer, create an APNs Auth Key and upload it to Firebase →
   Project settings → Cloud Messaging → Apple app configuration
   (Key ID + Team ID `9T9354WM82`).
3. In Firebase, add the iOS app `com.nevadaappearances.app`, then set
   `GOOGLE_SERVICE_INFO_PLIST_BASE64` to the base64 of its
   `GoogleService-Info.plist` (do not commit the plist; `ios/.gitignore`
   excludes it).
4. Deploy Firestore rules so the admin-only `push_tokens` collection is
   covered: `firebase deploy --only firestore:rules --project nevada-appearances`.
5. Replace the `REPLACE-WITH-NEVADA-REVERSED-CLIENT-ID` placeholders in
   `ios/App/App/Info.plist` (`GIDClientID` and the URL scheme) with the values
   from the Nevada `GoogleService-Info.plist`.

The iOS workflows only run in `jonroven1/nevada-appearances`.

Trigger a build with:

```bash
gh workflow run "iOS → TestFlight" --ref main
```

## Request features

- **Three-tier pricing** — Minimum, Recommended (by county/time/complexity), Better Offer
- **Remote appearance** toggle
- **File attachments** — PDF, Word, images via Firebase Storage
- **Case types** — Civil, Family, Criminal, Immigration, workers' comp (Nevada Hearings Division), and more

## User flows

### Hiring firm
1. Sign up → complete firm profile
2. Add payment method (Stripe SetupIntent)
3. Submit appearance request → notify covering attorneys
4. Charged only when an attorney accepts

### Appearance attorney
1. Sign up → complete profile with State Bar of Nevada number, counties, courts
   → wait for manual State Bar review
2. See open requests on dashboard
3. Accept a request → firm is charged via Stripe (fee held on the platform)
4. Appear, then submit the appearance report on the request page → fee releases
   after the firm review window (or sooner if the firm approves)

## Project structure

```
src/
  app/              # Pages and API routes
  components/       # UI, layout, auth, Stripe
  contexts/         # AuthProvider
  lib/              # Firebase, Stripe, types, constants
firestore.rules     # Prototype security rules
firestore.indexes.json
```

## Security

Prototype Firestore security rules are included. Review and harden before production launch. Payment operations run server-side via Firebase Admin + Stripe.
