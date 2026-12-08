---
name: support-ops
description: >-
  Handle Nevada Appearances support tickets from info@: matched-request
  cancellation with Stripe Connect refund, attorney/firm account deletion, and
  outbound mail via Resend as info@nevadaappearances.com. Use when support
  email asks to cancel coverage, delete a profile/account, or process a refund
  after match.
---

# Support ops (Nevada Appearances)

All customer-facing support email must send **From / Reply-To**:
`Nevada Appearances <info@nevadaappearances.com>` via **Resend**.
Do not use personal Gmail/Outlook for these notices.

Confirm the plan with the user before any write (refund, delete, status change).
After approval, execute; do not leave half-done.

## Resend (info@)

```bash
KEY=$(npx -y firebase-tools@latest apphosting:secrets:access RESEND_API_KEY \
  --project nevada-appearances | tr -d '\n')

curl -sS https://api.resend.com/emails \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "from":"Nevada Appearances <info@nevadaappearances.com>",
    "to":["recipient@example.com"],
    "reply_to":"info@nevadaappearances.com",
    "subject":"…",
    "html":"<p>…</p>"
  }'
```

- End every `html` body with the logo footer (the app adds it automatically via `src/lib/email-footer.ts`; manual sends must include it):
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:32px;border-top:1px solid #e5e7eb;padding-top:16px;"><tr><td><a href="https://nevadaappearances.com" style="text-decoration:none;"><img src="https://nevadaappearances.com/logo.png" alt="Nevada Appearances" width="180" height="29" style="display:block;width:180px;max-width:100%;height:auto;border:0;outline:none;" /></a></td></tr></table>`
- Production secret: Firebase App Hosting `RESEND_API_KEY` (restricted send-only key).
- Local `.env.local` `EMAIL_FROM` may be `alerts@…`; **override to `info@` for support**.
- Job alerts can stay on `alerts@`; support replies use `info@`.

## Matched request cancel + refund

Firms can self-serve cancel matched requests before hearing start via
`POST /api/requests/[id]/cancel` (refund + reverse transfer + emails from info@).
Use this manual path only when self-serve fails or the hearing has already started.

### Lookup

1. Find request in Firestore `appearance_requests` (by case number, firm email → `users` → `firmId`, or request id).
2. Confirm `status`, `stripePaymentIntentId`, `attorneyId` / `attorneyName`, amounts.
3. Check `earnings/{requestId}` if present.

### Execute (after user OK)

1. **Stripe refund** (destination charge with Connect transfer):

```js
await stripe.refunds.create({
  payment_intent: piId,
  reverse_transfer: true,
  refund_application_fee: true,
  reason: "requested_by_customer",
  metadata: { requestId, reason: "firm_cancelled_matched_appearance" },
});
```

Use the same Stripe mode as the PI (`livemode`). Local/App Hosting may still be `sk_test_…`.

2. **Firestore**
   - `appearance_requests/{id}`: `status: "cancelled"`, `cancelReason`, `cancelledAt`, `updatedAt`
   - `earnings/{id}` if exists: `status: "refunded"`, `refundedAt`, `updatedAt`

3. **Emails from info@**
   - Firm: cancelled + refund amount + case/hearing summary
   - Matched attorney: released from coverage; payout reversed

### Do not

- Refund without `reverse_transfer` / `refund_application_fee` on Connect destination charges.
- Skip notifying the attorney when they already accepted.

## Account / profile deletion

Self-serve: Profile → Delete account → `POST /api/account/delete` with
`{ "confirm": "DELETE" }`. Refuses if open/matched appearances exist.
Use this manual path for support emails or failed self-serve deletes.

### Lookup

1. Firebase Auth by email → UID
2. `users/{uid}`, `attorneys_public/{uid}` (attorneys)
3. Related: `appearance_requests` as firm or attorney, Storage under UID, Stripe Connect id on user doc
4. Block or warn if open/matched appearances still active

### Execute (after user OK)

1. Delete `attorneys_public/{uid}` if present
2. Delete `users/{uid}` (and any empty storage paths under that UID)
3. Delete Firebase Auth user
4. Optionally delete/deactivate Stripe Connect account (`stripe.accounts.del(acct_…)`) when user asked to leave the platform
5. Confirm via Resend from info@

## Still useful product follow-ups

- Admin UI for refund/cancel and user delete when self-serve is blocked
- Keep job alerts on `alerts@`; support helpers always use `info@` via `supportEmailFrom()`
