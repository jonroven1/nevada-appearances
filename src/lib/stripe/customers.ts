import type Stripe from "stripe";
import type { DocumentData, DocumentReference } from "firebase-admin/firestore";
import { getProfileFullName } from "@/lib/utils";

function isMissingStripeCustomer(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;

  const stripeError = error as {
    code?: string;
    param?: string;
    message?: string;
  };

  return (
    stripeError.code === "resource_missing" &&
    (stripeError.param === "customer" ||
      stripeError.param === "id" ||
      stripeError.message?.includes("No such customer") === true)
  );
}

/** Ensure the firm user has a live Stripe Customer id on their Firestore doc. */
export async function ensureStripeCustomer(
  stripe: Stripe,
  userRef: DocumentReference,
  user: DocumentData,
  uid: string
): Promise<string> {
  const customerId = user.stripeCustomerId as string | undefined;

  if (customerId) {
    try {
      const customer = await stripe.customers.retrieve(customerId);
      if (!customer.deleted) {
        return customerId;
      }
    } catch (error) {
      if (!isMissingStripeCustomer(error)) {
        throw error;
      }
    }
  }

  const customer = await stripe.customers.create({
    email: user.email,
    name: user.firmName ?? getProfileFullName(user),
    metadata: { firebaseUid: uid },
  });

  await userRef.update({
    stripeCustomerId: customer.id,
    hasPaymentMethod: false,
  });
  return customer.id;
}
