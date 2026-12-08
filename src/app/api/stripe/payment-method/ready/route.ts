import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import { notifyPaymentMethodSaved } from "@/lib/stripe/payment-method-notices";
import { getStripe } from "@/lib/stripe/server";

/**
 * Mark the firm as having a payment method after client-side SetupIntent
 * confirmation. Webhooks also set this flag; this endpoint covers the race
 * where the firm posts a request before the webhook lands.
 */
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.slice(7);
    const decoded = await verifyIdToken(token);
    const body = (await request.json()) as { setupIntentId?: string };

    if (!body.setupIntentId) {
      return NextResponse.json(
        { error: "setupIntentId is required." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const userRef = db.collection("users").doc(decoded.uid);
    const userSnap = await userRef.get();

    if (!userSnap.exists) {
      return NextResponse.json({ error: "User profile not found." }, { status: 404 });
    }

    const user = userSnap.data()!;
    if (user.role !== "firm") {
      return NextResponse.json(
        { error: "Only firms can save payment methods." },
        { status: 403 }
      );
    }

    const stripe = getStripe();
    const setupIntent = await stripe.setupIntents.retrieve(body.setupIntentId);

    if (setupIntent.metadata?.firebaseUid !== decoded.uid) {
      return NextResponse.json({ error: "Setup intent mismatch." }, { status: 403 });
    }

    if (setupIntent.status !== "succeeded") {
      return NextResponse.json(
        { error: "Payment method is not confirmed yet." },
        { status: 400 }
      );
    }

    const customerId =
      typeof setupIntent.customer === "string"
        ? setupIntent.customer
        : setupIntent.customer?.id;
    const paymentMethodId =
      typeof setupIntent.payment_method === "string"
        ? setupIntent.payment_method
        : setupIntent.payment_method?.id;

    if (!customerId || !paymentMethodId) {
      return NextResponse.json(
        { error: "Missing customer or payment method on setup intent." },
        { status: 400 }
      );
    }

    if (user.stripeCustomerId && user.stripeCustomerId !== customerId) {
      return NextResponse.json({ error: "Customer mismatch." }, { status: 403 });
    }

    await stripe.customers.update(customerId, {
      invoice_settings: { default_payment_method: paymentMethodId },
    });

    await userRef.update({
      stripeCustomerId: customerId,
      hasPaymentMethod: true,
      updatedAt: FieldValue.serverTimestamp(),
    });

    await notifyPaymentMethodSaved({
      db,
      uid: decoded.uid,
      setupIntentId: setupIntent.id,
      customerId,
      paymentMethodId,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Payment method ready error:", error);
    return NextResponse.json(
      { error: "Failed to save payment method." },
      { status: 500 }
    );
  }
}
