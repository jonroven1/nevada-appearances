import type { Firestore } from "firebase-admin/firestore";
import Stripe from "stripe";
import { FieldValue } from "firebase-admin/firestore";
import { captureServerAnalyticsEvent } from "@/lib/posthog-server";
import { calculateFees } from "@/lib/pricing";
import {
  markRequestMatched,
  revertRequestPaymentFailure,
} from "@/lib/stripe/request-payment";
import { appearanceTransferGroup } from "@/lib/stripe/release-attorney-payout";
import { getStripe } from "@/lib/stripe/server";

export const FIRM_PAYMENT_FAILED_CODE = "FIRM_PAYMENT_FAILED" as const;

export type ChargeLockedResult =
  | {
      ok: true;
      paymentIntentId: string;
      status: string;
      payoutsSetupNeeded: boolean;
    }
  | {
      ok: false;
      /** Attorney-safe message when accept surfaces this error. */
      error: string;
      /** Firm-facing Stripe / payment message for /charge. */
      firmError: string;
      code?: typeof FIRM_PAYMENT_FAILED_CODE;
      /** When true, unlock the request (status back to open). */
      revert: boolean;
      /** When true, keep attorney locked and wait for firm to fix payment. */
      keepLock: boolean;
    };

/**
 * Map Stripe charge failures so attorneys never see "Your card was declined"
 * about the hiring firm's card.
 */
export function mapFirmChargeError(error: unknown): Omit<
  Extract<ChargeLockedResult, { ok: false }>,
  "ok"
> {
  const stripeError =
    error instanceof Stripe.errors.StripeError ? error : null;
  const isCardIssue =
    error instanceof Stripe.errors.StripeCardError ||
    stripeError?.type === "card_error" ||
    stripeError?.code === "card_declined" ||
    stripeError?.code === "expired_card" ||
    stripeError?.code === "incorrect_cvc" ||
    stripeError?.code === "insufficient_funds" ||
    stripeError?.code === "authentication_required" ||
    stripeError?.decline_code != null;

  const firmError =
    stripeError?.message ||
    (error instanceof Error ? error.message : "Payment failed.");

  if (isCardIssue) {
    return {
      error:
        "The hiring firm's card was declined. You're locked on this job — we notified them to update payment. You weren't charged.",
      firmError:
        firmError ||
        "Your card was declined. Update your payment method and try again.",
      code: FIRM_PAYMENT_FAILED_CODE,
      revert: false,
      keepLock: true,
    };
  }

  return {
    error: firmError,
    firmError,
    revert: true,
    keepLock: false,
  };
}

/**
 * Charge the firm for a request already locked in `processing`.
 * Always charges the platform (no destination transfer). Attorney payout is
 * released only after the attorney submits the appearance report.
 */
export async function chargeLockedAppearanceRequest(input: {
  db: Firestore;
  requestId: string;
  firmCustomerId: string;
  firmId: string;
  attorneyId: string;
  connectAccountId: string;
  budgetCents: number;
  payoutsReady: boolean;
  idempotencyKey: string;
  source: string;
}): Promise<ChargeLockedResult> {
  const stripe = getStripe();
  const customer = await stripe.customers.retrieve(input.firmCustomerId);

  if (customer.deleted) {
    return {
      ok: false,
      error:
        "The hiring firm's payment profile is invalid. You're locked on this job — we notified them to update payment. You weren't charged.",
      firmError: "Your payment profile is invalid. Update your card and try again.",
      code: FIRM_PAYMENT_FAILED_CODE,
      revert: false,
      keepLock: true,
    };
  }

  const defaultPaymentMethod = customer.invoice_settings?.default_payment_method;
  let paymentMethodId =
    typeof defaultPaymentMethod === "string"
      ? defaultPaymentMethod
      : defaultPaymentMethod?.id;

  if (!paymentMethodId) {
    const methods = await stripe.paymentMethods.list({
      customer: input.firmCustomerId,
      type: "card",
      limit: 1,
    });
    paymentMethodId = methods.data[0]?.id;
  }

  if (!paymentMethodId) {
    return {
      ok: false,
      error:
        "The hiring firm has no valid card on file. You're locked on this job — we notified them to save a card. You weren't charged.",
      firmError: "Save a card first, then complete payment.",
      code: FIRM_PAYMENT_FAILED_CODE,
      revert: false,
      keepLock: true,
    };
  }

  const paymentMethod = await stripe.paymentMethods.retrieve(paymentMethodId);
  const cardFunding =
    paymentMethod.type === "card"
      ? (paymentMethod.card?.funding ?? "unknown")
      : paymentMethod.type;
  const { platformFeeCents, cardProcessingFeeCents, totalCents } = calculateFees(
    input.budgetCents
  );

  const requestRef = input.db.collection("appearance_requests").doc(input.requestId);
  await requestRef.update({
    platformFeeCents,
    cardProcessingFeeCents,
    totalCents,
    updatedAt: FieldValue.serverTimestamp(),
  });

  const piParams: Stripe.PaymentIntentCreateParams = {
    amount: totalCents,
    currency: "usd",
    customer: input.firmCustomerId,
    payment_method: paymentMethodId,
    off_session: true,
    confirm: true,
    // Separate charge + later transfer: funds stay on the platform until the
    // attorney's appearance report releases them (see release-attorney-payout).
    transfer_group: appearanceTransferGroup(input.requestId),
    metadata: {
      requestId: input.requestId,
      firmId: input.firmId,
      attorneyId: input.attorneyId,
      attorneyAmountCents: String(input.budgetCents),
      platformFeeCents: String(platformFeeCents),
      cardProcessingFeeCents: String(cardProcessingFeeCents),
      cardFunding,
      // Informational only — transfer happens after the appearance report.
      payoutsReady: input.payoutsReady ? "true" : "false",
      holdUntilReport: "true",
    },
  };

  let paymentIntent: Stripe.PaymentIntent;
  try {
    paymentIntent = await stripe.paymentIntents.create(piParams, {
      idempotencyKey: input.idempotencyKey,
    });
  } catch (error) {
    return { ok: false, ...mapFirmChargeError(error) };
  }

  if (paymentIntent.status === "succeeded") {
    await markRequestMatched(input.db, input.requestId, paymentIntent.id, {
      payoutsReady: input.payoutsReady,
    });
    await captureServerAnalyticsEvent({
      distinctId: input.firmId,
      event: "card_payment",
      insertId: `card_payment:${paymentIntent.id}`,
      properties: {
        request_id: input.requestId,
        payment_intent_id: paymentIntent.id,
        attorney_id: input.attorneyId,
        amount_cents: totalCents,
        total_cents: totalCents,
        value: totalCents / 100,
        currency: "USD",
        payment_status: paymentIntent.status,
        source: input.source,
        payouts_ready: input.payoutsReady,
      },
    });
    return {
      ok: true,
      paymentIntentId: paymentIntent.id,
      status: paymentIntent.status,
      payoutsSetupNeeded: !input.payoutsReady,
    };
  }

  // Off-session confirm should usually succeed or throw; non-succeeded is a firm payment issue.
  await requestRef.update({
    stripePaymentIntentId: paymentIntent.id,
    awaitingFirmPayment: true,
    updatedAt: FieldValue.serverTimestamp(),
  });

  return {
    ok: false,
    error:
      "The hiring firm's payment didn't go through. You're locked on this job — we notified them to complete payment. You weren't charged.",
    firmError:
      "Payment didn't complete. Update your card if needed, then try Pay and confirm again.",
    code: FIRM_PAYMENT_FAILED_CODE,
    revert: false,
    keepLock: true,
  };
}

export async function revertIfNeeded(
  db: Firestore,
  requestId: string,
  revert: boolean
) {
  if (revert) {
    await revertRequestPaymentFailure(db, requestId);
  }
}
