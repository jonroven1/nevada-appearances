import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import {
  chargeLockedAppearanceRequest,
  revertIfNeeded,
} from "@/lib/stripe/charge-matched-request";
import { ensureStripeCustomer } from "@/lib/stripe/customers";
import {
  isStripeTransfersActive,
  retrieveRecipientAccount,
} from "@/lib/stripe/connect";
import { getStripe } from "@/lib/stripe/server";

/**
 * Firm completes payment after an attorney accepted without a card on file.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getAdminDb();
  const requestRef = db.collection("appearance_requests").doc(id);

  try {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const decoded = await verifyIdToken(authHeader.slice(7));
    const snap = await requestRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }

    const appearance = snap.data()!;
    if (appearance.firmId !== decoded.uid) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (appearance.status !== "processing" || !appearance.attorneyId) {
      return NextResponse.json(
        { error: "This request is not awaiting firm payment." },
        { status: 400 }
      );
    }

    const firmRef = db.collection("users").doc(decoded.uid);
    const firmSnap = await firmRef.get();
    if (!firmSnap.exists) {
      return NextResponse.json({ error: "Firm not found." }, { status: 404 });
    }

    const firm = firmSnap.data()!;
    const stripe = getStripe();
    const customerId = await ensureStripeCustomer(
      stripe,
      firmRef,
      firm,
      decoded.uid
    );

    // Re-read after ensureStripeCustomer may have updated the doc.
    const firmFresh = (await firmRef.get()).data()!;
    if (!firmFresh.hasPaymentMethod) {
      return NextResponse.json(
        {
          code: "PAYMENT_METHOD_REQUIRED",
          error: "Save a card first, then complete payment.",
        },
        { status: 400 }
      );
    }

    const attorneySnap = await db
      .collection("users")
      .doc(String(appearance.attorneyId))
      .get();
    const connectAccountId = attorneySnap.data()?.stripeConnectAccountId as
      | string
      | undefined;
    if (!connectAccountId) {
      return NextResponse.json(
        { error: "Attorney payout account missing. Contact support." },
        { status: 400 }
      );
    }

    const connectAccount = await retrieveRecipientAccount(connectAccountId);
    const payoutsReady = isStripeTransfersActive(connectAccount);

    // New key per attempt so a prior decline doesn't block retry after card update.
    const charged = await chargeLockedAppearanceRequest({
      db,
      requestId: id,
      firmCustomerId: customerId,
      firmId: decoded.uid,
      attorneyId: String(appearance.attorneyId),
      connectAccountId,
      budgetCents: appearance.budgetCents as number,
      payoutsReady,
      idempotencyKey: `charge-${id}-${Date.now()}`,
      source: "charge_api",
    });

    if (!charged.ok) {
      if (charged.keepLock) {
        await requestRef.update({
          awaitingFirmPayment: true,
          updatedAt: FieldValue.serverTimestamp(),
        });
        return NextResponse.json(
          {
            error: charged.firmError || charged.error,
            code: charged.code,
          },
          { status: 400 }
        );
      }

      await revertIfNeeded(db, id, charged.revert);
      return NextResponse.json(
        { error: charged.firmError || charged.error },
        { status: 400 }
      );
    }

    await requestRef.update({
      awaitingFirmPayment: false,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({
      success: true,
      paymentIntentId: charged.paymentIntentId,
      status: charged.status,
      payoutsSetupNeeded: charged.payoutsSetupNeeded,
    });
  } catch (error) {
    console.error("Charge request error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to charge request.",
      },
      { status: 500 }
    );
  }
}
