import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import {
  attorneyDisplayName,
  createConnectOnboardingLink,
  createRecipientAccount,
  ensureTaxReportingCapability,
  isStripeTransfersActive,
  isTaxReportingReady,
  retrieveAccountTaxStatus,
  retrieveRecipientAccount,
  taxReportingNeedsInfo,
} from "@/lib/stripe/connect";
import {
  attorneyCannotAcceptReason,
  isAttorneyApproved,
} from "@/lib/attorney-verification";

export async function POST(request: NextRequest) {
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
        { error: "Only appearance attorneys can set up payouts." },
        { status: 403 }
      );
    }

    const publicSnap = await db
      .collection("attorneys_public")
      .doc(decoded.uid)
      .get();
    if (!publicSnap.exists || !isAttorneyApproved(publicSnap.data())) {
      return NextResponse.json(
        {
          error:
            attorneyCannotAcceptReason(publicSnap.data()) ??
            "Your account is under review. Payouts unlock after admin approval.",
        },
        { status: 403 }
      );
    }

    const user = userSnap.data()!;
    let accountId = user.stripeConnectAccountId as string | undefined;

    if (!accountId) {
      const account = await createRecipientAccount({
        email: (user.email as string) || decoded.email || "",
        displayName: attorneyDisplayName(user),
        uid: decoded.uid,
      });
      accountId = account.id;
      await userRef.update({
        stripeConnectAccountId: accountId,
        stripeConnectPayoutsEnabled: isStripeTransfersActive(account),
        stripeConnectTaxReportingReady: false,
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else {
      // Existing accounts created before 1099 support still need the capability.
      await ensureTaxReportingCapability(accountId);
    }

    const [recipient, taxAccount] = await Promise.all([
      retrieveRecipientAccount(accountId),
      retrieveAccountTaxStatus(accountId),
    ]);

    const payoutsEnabled = isStripeTransfersActive(recipient);
    const taxReportingReady = isTaxReportingReady(taxAccount);
    const needsTaxInfo = taxReportingNeedsInfo(taxAccount);

    await userRef.update({
      stripeConnectPayoutsEnabled: payoutsEnabled,
      stripeConnectTaxReportingReady: taxReportingReady,
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (payoutsEnabled && taxReportingReady) {
      const wasComplete =
        Boolean(user.stripeConnectPayoutsEnabled) &&
        Boolean(user.stripeConnectTaxReportingReady);
      if (!wasComplete) {
        const { captureServerAnalyticsEvent } = await import(
          "@/lib/posthog-server"
        );
        await captureServerAnalyticsEvent({
          distinctId: decoded.uid,
          event: "payout_setup_completed",
          insertId: `payout_setup_completed:${accountId}`,
          properties: {
            role: "attorney",
            stripe_account_id: accountId,
            source: "connect_onboard",
          },
        });
      }
      return NextResponse.json({
        url: null,
        payoutsEnabled: true,
        taxReportingReady: true,
        accountId,
      });
    }

    let returnPath: string | undefined;
    let refreshPath: string | undefined;
    try {
      const body = (await request.json()) as {
        returnPath?: string;
        refreshPath?: string;
      };
      if (typeof body.returnPath === "string" && body.returnPath.startsWith("/")) {
        returnPath = body.returnPath;
      }
      if (typeof body.refreshPath === "string" && body.refreshPath.startsWith("/")) {
        refreshPath = body.refreshPath;
      }
    } catch {
      // No JSON body — use default earnings return URLs.
    }

    const link = await createConnectOnboardingLink(accountId, {
      returnPath,
      refreshPath,
    });
    return NextResponse.json({
      url: link.url,
      payoutsEnabled,
      taxReportingReady,
      needsTaxInfo,
      accountId,
    });
  } catch (error) {
    console.error("Connect onboard error:", error);
    const rawMessage =
      error instanceof Error ? error.message : "Failed to start payouts setup.";
    const code =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      typeof (error as { code?: unknown }).code === "string"
        ? (error as { code: string }).code
        : undefined;

    const message =
      code === "account_create_activation_required" ||
      rawMessage.includes("must be activated in order to create accounts")
        ? "Stripe Connect platform setup is incomplete on the live account. As the Stripe account owner, finish Connect → Setup guide → Go live (verify identity + confirm integration choices), and complete Settings → Connect → Platform profile acknowledgements. Then retry payouts setup."
        : rawMessage.includes("Accounts v2 is not enabled") ||
            rawMessage.includes("platform-setup") ||
            code === "non_connect_platform_accounts_v2_access_blocked"
          ? "Stripe Connect is not enabled on this Stripe account yet. In the Stripe Dashboard, open Settings → Connect → Get started (platform setup), choose a Marketplace platform, then try again."
          : rawMessage;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
