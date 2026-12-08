import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import { ensureStripeCustomer } from "@/lib/stripe/customers";
import { getStripe } from "@/lib/stripe/server";
import { FIRM_EXCLUDED_PAYMENT_METHOD_TYPES } from "@/lib/stripe/payment-methods";

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.slice(7);
    const decoded = await verifyIdToken(token);
    const db = getAdminDb();
    const userRef = db.collection("users").doc(decoded.uid);
    const userSnap = await userRef.get();

    if (!userSnap.exists) {
      return NextResponse.json({ error: "User profile not found." }, { status: 404 });
    }

    const user = userSnap.data()!;
    if (user.role !== "firm") {
      return NextResponse.json({ error: "Only firms can add payment methods." }, { status: 403 });
    }

    const stripe = getStripe();
    const customerId = await ensureStripeCustomer(
      stripe,
      userRef,
      user,
      decoded.uid
    );

    const setupIntent = await stripe.setupIntents.create({
      customer: customerId,
      // Keep Dashboard dynamic methods, but only offer Apple Pay (via card
      // wallet) and card in the Payment Element.
      excluded_payment_method_types: FIRM_EXCLUDED_PAYMENT_METHOD_TYPES,
      usage: "off_session",
      metadata: { firebaseUid: decoded.uid },
    });

    return NextResponse.json({ clientSecret: setupIntent.client_secret });
  } catch (error) {
    console.error("Setup intent error:", error);
    return NextResponse.json({ error: "Failed to create setup intent." }, { status: 500 });
  }
}
