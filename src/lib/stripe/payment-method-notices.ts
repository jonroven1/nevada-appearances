import type Stripe from "stripe";
import type { Firestore } from "firebase-admin/firestore";
import {
  buildPaymentMethodNotice,
  deliverAccountEmail,
  type PaymentMethodAction,
} from "@/lib/account-notices";
import { getStripe } from "@/lib/stripe/server";

export const ACCOUNT_NOTICE_DEDUPE_COLLECTION = "account_notice_dedupe";

export function cardLabel(pm: Pick<Stripe.PaymentMethod, "card"> | null | undefined): string | undefined {
  const card = pm?.card;
  if (!card?.last4) return undefined;
  const brand = card.display_brand || card.brand || "Card";
  const pretty = brand
    .split(/[_\s]+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  return `${pretty} ending in ${card.last4}`;
}

/** Returns true only for the first caller with this key. */
async function claimOnce(db: Firestore, key: string): Promise<boolean> {
  const ref = db.collection(ACCOUNT_NOTICE_DEDUPE_COLLECTION).doc(key);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) return false;
    tx.set(ref, {
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });
    return true;
  });
}

async function sendForUser(
  user: Record<string, unknown> | undefined,
  action: PaymentMethodAction,
  label: string | undefined,
  context: string
) {
  const email = typeof user?.email === "string" ? user.email : null;
  const firstName = typeof user?.firstName === "string" ? user.firstName : "";
  await deliverAccountEmail(
    email,
    buildPaymentMethodNotice({ firstName, action, cardLabel: label, occurredAt: new Date() }),
    context
  );
}

/**
 * Card saved through a SetupIntent. Both the client confirmation route and
 * the setup_intent.succeeded webhook call this; only the first one sends.
 */
export async function notifyPaymentMethodSaved(input: {
  db: Firestore;
  uid: string;
  setupIntentId: string;
  customerId?: string | null;
  paymentMethodId?: string | null;
}): Promise<void> {
  try {
    if (!(await claimOnce(input.db, `pm_saved_${input.setupIntentId}`))) return;

    const stripe = getStripe();
    let label: string | undefined;
    let action: PaymentMethodAction = "added";
    if (input.paymentMethodId) {
      label = cardLabel(await stripe.paymentMethods.retrieve(input.paymentMethodId));
    }
    if (input.customerId) {
      const methods = await stripe.customers.listPaymentMethods(input.customerId, {
        type: "card",
        limit: 3,
      });
      if (methods.data.length > 1) action = "updated";
    }

    const userSnap = await input.db.collection("users").doc(input.uid).get();
    await sendForUser(userSnap.data(), action, label, `payment_method_${action} uid=${input.uid}`);
  } catch (err) {
    console.error(`[account-email] payment method saved notice failed uid=${input.uid}`, err);
  }
}

/** payment_method.detached webhook — card removed from the firm's customer. */
export async function notifyPaymentMethodRemoved(input: {
  db: Firestore;
  paymentMethod: Stripe.PaymentMethod;
  previousCustomerId?: string | null;
}): Promise<void> {
  try {
    const customerId = input.previousCustomerId;
    if (!customerId) return;
    if (!(await claimOnce(input.db, `pm_removed_${input.paymentMethod.id}`))) return;

    const users = await input.db
      .collection("users")
      .where("stripeCustomerId", "==", customerId)
      .limit(1)
      .get();
    if (users.empty) return;
    const userDoc = users.docs[0];
    await sendForUser(
      userDoc.data(),
      "removed",
      cardLabel(input.paymentMethod),
      `payment_method_removed uid=${userDoc.id}`
    );
  } catch (err) {
    console.error("[account-email] payment method removed notice failed", err);
  }
}
