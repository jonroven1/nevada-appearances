import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import {
  createConnectLoginLink,
  isStripeTransfersActive,
  retrieveRecipientAccount,
} from "@/lib/stripe/connect";

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const decoded = await verifyIdToken(authHeader.slice(7));
    const db = getAdminDb();
    const userSnap = await db.collection("users").doc(decoded.uid).get();

    if (!userSnap.exists || userSnap.data()?.role !== "attorney") {
      return NextResponse.json(
        { error: "Only appearance attorneys can open the payouts dashboard." },
        { status: 403 }
      );
    }

    const accountId = userSnap.data()?.stripeConnectAccountId as string | undefined;
    if (!accountId) {
      return NextResponse.json(
        { error: "Complete payouts setup first." },
        { status: 400 }
      );
    }

    const account = await retrieveRecipientAccount(accountId);
    const payoutsEnabled = isStripeTransfersActive(account);

    await db.collection("users").doc(decoded.uid).update({
      stripeConnectPayoutsEnabled: payoutsEnabled,
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (!payoutsEnabled) {
      return NextResponse.json(
        { error: "Finish payouts onboarding before opening the Stripe dashboard." },
        { status: 400 }
      );
    }

    const login = await createConnectLoginLink(accountId);
    return NextResponse.json({ url: login.url });
  } catch (error) {
    console.error("Connect login error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to open payouts dashboard.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
