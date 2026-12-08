import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import Stripe from "stripe";
import { getAdminDb } from "@/lib/firebase/admin";
import { sendOpsEventEmail } from "@/lib/email";
import { captureServerAnalyticsEvent } from "@/lib/posthog-server";
import {
  markRequestMatched,
  revertRequestPaymentFailure,
} from "@/lib/stripe/request-payment";
import {
  notifyPaymentMethodRemoved,
  notifyPaymentMethodSaved,
} from "@/lib/stripe/payment-method-notices";
import { getStripe } from "@/lib/stripe/server";
import { formatCurrency } from "@/lib/utils";

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  const webhookSecrets = [
    process.env.STRIPE_WEBHOOK_SECRET,
    process.env.STRIPE_CONNECT_WEBHOOK_SECRET,
  ]
    .flatMap((value) => (value ? value.split(",") : []))
    .map((value) => value.trim())
    .filter(Boolean);

  if (webhookSecrets.length === 0) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  let event: Stripe.Event | undefined;
  let lastError: unknown;

  const stripe = getStripe();
  for (const webhookSecret of webhookSecrets) {
    try {
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
      break;
    } catch (error) {
      lastError = error;
    }
  }

  if (!event) {
    console.error("Webhook signature verification failed:", lastError);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const db = getAdminDb();

  try {
    if (event.type === "setup_intent.succeeded") {
      const setupIntent = event.data.object as Stripe.SetupIntent;
      const uid = setupIntent.metadata?.firebaseUid;
      const customerId =
        typeof setupIntent.customer === "string"
          ? setupIntent.customer
          : setupIntent.customer?.id;
      const paymentMethodId =
        typeof setupIntent.payment_method === "string"
          ? setupIntent.payment_method
          : setupIntent.payment_method?.id;

      if (uid) {
        const userRef = db.collection("users").doc(uid);
        const userSnap = await userRef.get();
        if (userSnap.exists) {
          await userRef.update({
            hasPaymentMethod: true,
            updatedAt: FieldValue.serverTimestamp(),
          });
          await captureServerAnalyticsEvent({
            distinctId: uid,
            event: "payment_method_saved",
            insertId: `payment_method_saved:${setupIntent.id}`,
            properties: {
              source: "stripe_webhook",
              setup_intent_id: setupIntent.id,
            },
          });
        } else {
          console.warn(
            "setup_intent.succeeded for unknown firebaseUid; skipping user update",
            uid
          );
        }
      }

      if (customerId && paymentMethodId) {
        const stripe = getStripe();
        await stripe.customers.update(customerId, {
          invoice_settings: { default_payment_method: paymentMethodId },
        });
      }

      if (uid) {
        await notifyPaymentMethodSaved({
          db,
          uid,
          setupIntentId: setupIntent.id,
          customerId,
          paymentMethodId,
        });
      }
    }

    if (event.type === "payment_method.detached") {
      const paymentMethod = event.data.object as Stripe.PaymentMethod;
      const previous = event.data.previous_attributes as
        | { customer?: string | Stripe.Customer | null }
        | undefined;
      const previousCustomerId =
        typeof previous?.customer === "string"
          ? previous.customer
          : previous?.customer?.id ?? null;
      await notifyPaymentMethodRemoved({ db, paymentMethod, previousCustomerId });
    }

    if (event.type === "payment_intent.succeeded") {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      const requestId = paymentIntent.metadata?.requestId;
      const firmId = paymentIntent.metadata?.firmId;
      const attorneyId = paymentIntent.metadata?.attorneyId;
      const currency = paymentIntent.currency?.toUpperCase() ?? "USD";

      if (requestId) {
        await markRequestMatched(db, requestId, paymentIntent.id);
      }

      if (firmId) {
        await captureServerAnalyticsEvent({
          distinctId: firmId,
          event: "card_payment",
          insertId: `card_payment:${paymentIntent.id}`,
          properties: {
            request_id: requestId,
            payment_intent_id: paymentIntent.id,
            attorney_id: attorneyId,
            amount_cents: paymentIntent.amount,
            total_cents: paymentIntent.amount,
            value: paymentIntent.amount / 100,
            currency,
            payment_status: paymentIntent.status,
            source: "stripe_webhook",
          },
        });
      }

      void sendOpsEventEmail({
        type: "payment_made",
        subject: `Payment made: ${formatCurrency(paymentIntent.amount)}${
          requestId ? ` — ${requestId}` : ""
        }`,
        lines: [
          ["paymentIntentId", paymentIntent.id],
          ["requestId", requestId],
          ["firmId", firmId],
          ["attorneyId", attorneyId],
          ["amount", formatCurrency(paymentIntent.amount)],
          ["currency", currency],
          ["status", paymentIntent.status],
        ],
      });
    }

    if (event.type === "payment_intent.payment_failed") {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      const requestId = paymentIntent.metadata?.requestId;

      if (requestId) {
        // Skips unlock when awaitingFirmPayment (firm must update card) or when
        // this PI is not the request's current charge attempt.
        await revertRequestPaymentFailure(db, requestId, {
          paymentIntentId: paymentIntent.id,
        });
      }
    }

    // Keep attorney payout readiness in sync after Connect onboarding updates.
    if (
      event.type === "account.updated" ||
      event.type === "capability.updated"
    ) {
      const object = event.data.object as { id?: string; account?: string };
      const accountId =
        event.type === "account.updated" ? object.id : object.account;

      if (accountId) {
        const users = await db
          .collection("users")
          .where("stripeConnectAccountId", "==", accountId)
          .limit(1)
          .get();

        if (!users.empty) {
          const {
            retrieveRecipientAccount,
            retrieveAccountTaxStatus,
            isStripeTransfersActive,
            isTaxReportingReady,
          } = await import("@/lib/stripe/connect");
          const [recipient, taxAccount] = await Promise.all([
            retrieveRecipientAccount(accountId),
            retrieveAccountTaxStatus(accountId),
          ]);
          const userDoc = users.docs[0];
          const prior = userDoc.data();
          const payoutsEnabled = isStripeTransfersActive(recipient);
          const taxReportingReady = isTaxReportingReady(taxAccount);
          const wasComplete =
            Boolean(prior.stripeConnectPayoutsEnabled) &&
            Boolean(prior.stripeConnectTaxReportingReady);
          const nowComplete = payoutsEnabled && taxReportingReady;

          await userDoc.ref.update({
            stripeConnectPayoutsEnabled: payoutsEnabled,
            stripeConnectTaxReportingReady: taxReportingReady,
            updatedAt: FieldValue.serverTimestamp(),
          });

          if (nowComplete && !wasComplete) {
            await captureServerAnalyticsEvent({
              distinctId: userDoc.id,
              event: "payout_setup_completed",
              insertId: `payout_setup_completed:${accountId}`,
              properties: {
                role: "attorney",
                stripe_account_id: accountId,
                source: "stripe_webhook",
              },
            });
          }

          // Flush payouts already approved for release that waited on Connect.
          // The release gate re-checks report + dispute state; `held` never pays here.
          if (payoutsEnabled) {
            const { releaseAttorneyPayout } = await import(
              "@/lib/stripe/release-attorney-payout"
            );
            const pending = await db
              .collection("earnings")
              .where("attorneyId", "==", userDoc.id)
              .where("status", "==", "pending_payout")
              .limit(20)
              .get();

            for (const earningDoc of pending.docs) {
              const requestId = earningDoc.id;
              try {
                await releaseAttorneyPayout(db, requestId, {
                  trigger: "connect_ready",
                });
              } catch (transferError) {
                console.error(
                  "Pending payout transfer failed:",
                  requestId,
                  transferError
                );
              }
            }
          }
        }
      }
    }
  } catch (error) {
    console.error("Webhook handler error:", error);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
