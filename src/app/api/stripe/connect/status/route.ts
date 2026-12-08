import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import {
  ensureTaxReportingCapability,
  isStripeTransfersActive,
  isTaxReportingReady,
  retrieveAccountTaxStatus,
  retrieveRecipientAccount,
  taxReportingNeedsInfo,
} from "@/lib/stripe/connect";

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const decoded = await verifyIdToken(authHeader.slice(7));
    const db = getAdminDb();
    const userRef = db.collection("users").doc(decoded.uid);
    const userSnap = await userRef.get();

    if (!userSnap.exists || userSnap.data()?.role !== "attorney") {
      return NextResponse.json(
        { error: "Only appearance attorneys have payout status." },
        { status: 403 }
      );
    }

    const user = userSnap.data()!;
    const accountId = user.stripeConnectAccountId as string | undefined;

    if (!accountId) {
      return NextResponse.json({
        accountId: null,
        payoutsEnabled: false,
        taxReportingReady: false,
        needsTaxInfo: false,
        detailsSubmitted: false,
      });
    }

    await ensureTaxReportingCapability(accountId);

    const [recipient, taxAccount] = await Promise.all([
      retrieveRecipientAccount(accountId),
      retrieveAccountTaxStatus(accountId),
    ]);

    const payoutsEnabled = isStripeTransfersActive(recipient);
    const taxReportingReady = isTaxReportingReady(taxAccount);
    const needsTaxInfo = taxReportingNeedsInfo(taxAccount);
    const currentlyDue = taxAccount.requirements?.currently_due ?? [];

    await userRef.update({
      stripeConnectPayoutsEnabled: payoutsEnabled,
      stripeConnectTaxReportingReady: taxReportingReady,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({
      accountId,
      payoutsEnabled,
      taxReportingReady,
      needsTaxInfo,
      detailsSubmitted: currentlyDue.length === 0,
      currentlyDueCount: currentlyDue.length,
    });
  } catch (error) {
    console.error("Connect status error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to load payout status.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
