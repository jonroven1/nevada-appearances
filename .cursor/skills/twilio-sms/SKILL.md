---
name: twilio-sms
description: >-
  Send transactional SMS for Nevada Appearances via Twilio (job alerts,
  approval digests). Use when wiring or debugging attorney text alerts, Twilio
  env/secrets, Messaging Service, opt-in consent, or inbound STOP/HELP webhook.
---

# Twilio SMS (Nevada Appearances)

Transactional texts only (job alerts, approval digests, opt-in confirmation). Marketing SMS is out of scope unless the user explicitly asks.

## When to use

- Send or fix attorney SMS job alerts / approval digests
- Add Twilio env vars, secrets, or Messaging Service SID
- Handle STOP/HELP/START opt-in and sync to Firestore
- Toll-free verification / public SMS Terms (`/sms`)

Prefer the app helper `src/lib/sms.ts` (`sendJobAlertSms`, `isSmsConfigured`) over raw Twilio calls. Consent copy lives in `src/lib/sms-consent.ts`.

## Credentials

| Env | Purpose |
|-----|---------|
| `TWILIO_ACCOUNT_SID` | Account SID |
| `TWILIO_AUTH_TOKEN` | Auth token (server only; App Hosting secret) |
| `TWILIO_MESSAGING_SERVICE_SID` | Preferred sender (Messaging Service) |
| `TWILIO_FROM_NUMBER` | Fallback E.164 From if no Messaging Service |

Local: `.env.local`. Production: Firebase App Hosting secrets (same pattern as `RESEND_API_KEY`).

Never commit tokens. Never log full auth tokens, full message bodies, or full phone numbers (last 4 digits only).

## Product rules

1. **Explicit opt-in** — Only text attorneys with a phone on file and `smsAlertsEnabled === true`. Missing/undefined must **not** receive texts (legacy default-on is gone).
2. **Consent fields** on `users`: `smsAlertsEnabled`, `smsConsentAt`, `smsConsentSource` (`signup_web_form` | `settings` | `keyword_start`), `smsConsentText` (e.g. `v1-2026-12`), `smsOptOutAt`, `smsOptInConfirmSentAt`.
3. **E.164** — Normalize US numbers via `toE164Us` in `src/lib/sms.ts` before send.
4. **Message format** — Bodies start with `Nevada Appearances:` and end with `Reply STOP to opt out.` Include request link `${NEXT_PUBLIC_APP_URL}/requests/{id}` for job alerts.
5. **Channels** — Prefer Messaging Service SID. Fallback to `TWILIO_FROM_NUMBER`.
6. **No-op if unset** — If Twilio env is missing, SMS helpers return `{ sent: false, skipped: "..." }` and email still sends.
7. **Pair with email** — Approval digests and new-request alerts should still email; SMS is additive and gated independently.
8. **Confirm writes** — Confirm with the user before sending one-off manual texts or changing production Twilio config.

## Inbound webhook

- Route: `POST /api/twilio/inbound` (`src/app/api/twilio/inbound/route.ts`)
- Validates `X-Twilio-Signature` with `twilio.validateRequest` + `TWILIO_AUTH_TOKEN` + public URL
- **STOP / STOPALL / UNSUBSCRIBE / CANCEL / END / QUIT** → `smsAlertsEnabled: false`, `smsOptOutAt`; empty TwiML (Messaging Service Advanced Opt-Out replies)
- **START / UNSTOP** → opt in + `smsConsentSource: "keyword_start"`; send confirmation SMS
- **HELP / INFO** → TwiML reply with help copy + `info@nevadaappearances.com`
- Production Messaging Service inbound URL: `https://nevadaappearances.com/api/twilio/inbound`
- Public proof page: `https://nevadaappearances.com/sms` (+ `/sms-optin-screenshot.png`)

## Code entry points

- `src/lib/sms.ts` — `isSmsConfigured`, `toE164Us`, `sendSms`, `sendJobAlertSms`, `sendApprovalOpenJobsSms`, `sendOptInConfirmationSms`
- `src/lib/sms-consent.ts` — consent version/copy, keyword lists, `isSmsOptedIn`
- `src/components/sms/SmsConsentCheckbox.tsx` — unchecked-by-default UI (onboarding + profile)
- `POST /api/sms/opt-in-confirm` — one-time confirmation after web opt-in
- Wired from:
  - `src/app/api/requests/[id]/notify/route.ts` (new open request → matching attorneys)
  - `src/lib/attorney-approval.ts` (approved by an admin after State Bar of Nevada review → open jobs in counties)
- Owner alerts: `src/lib/admin-alerts.ts` texts `ADMIN_ALERT_PHONE` (comma-separated) on attorney signup / auto-approval / review flag. No STOP footer (owner, not a consumer); skipped when unset.
- Phone source: `users.phone` (10 national digits)

## Send pattern

```ts
import { sendJobAlertSms, isSmsConfigured } from "@/lib/sms";

if (isSmsConfigured() && user.smsAlertsEnabled === true) {
  await sendJobAlertSms({
    to: String(user.phone),
    county,
    hearingType,
    hearingDate,
    budgetCents,
    requestId: id,
  });
}
```

Keep bodies short. Include request deep link: `${NEXT_PUBLIC_APP_URL}/requests/{id}`.

## Ops / Claude checklist

1. Confirm Twilio is configured (`isSmsConfigured()` or env present).
2. Resolve attorney by email/UID → phone + **`smsAlertsEnabled === true`**.
3. Confirm message text and recipient with the user before a manual send.
4. Prefer Messaging Service; note trial accounts can only text verified numbers.
5. After production secret changes, redeploy App Hosting.
6. For support STOP requests, set `smsAlertsEnabled: false` and `smsOptOutAt` on their `users` doc.

## Related plugin skills

For account setup, Messaging Services, or delivery debugging, also load the Twilio Developer Kit skills (`twilio-account-setup`, `twilio-messaging-services`, `twilio-send-message`, `twilio-sms-send-message`).
