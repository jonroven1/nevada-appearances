import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import { isPlatformAdminToken } from "@/lib/admin";
import {
  sendFirmPaymentRequiredEmail,
  sendOpsEventEmail,
} from "@/lib/email";
import {
  chargeLockedAppearanceRequest,
  FIRM_PAYMENT_FAILED_CODE,
  revertIfNeeded,
} from "@/lib/stripe/charge-matched-request";
import {
  createRecipientAccount,
  isStripeTransfersActive,
  retrieveRecipientAccount,
} from "@/lib/stripe/connect";
import { formatDate, formatFullName } from "@/lib/utils";
import { isPastExpiry } from "@/lib/request-expiry";
import { expireRequestIfDue } from "@/lib/request-lifecycle";
import {
  attorneyCannotAcceptReason,
  isAttorneyApproved,
} from "@/lib/attorney-verification";
import { calculateFees } from "@/lib/pricing";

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

    const token = authHeader.slice(7);
    const decoded = await verifyIdToken(token);

    const expiryPreview = await requestRef.get();
    if (
      expiryPreview.exists &&
      isPastExpiry({
        status: expiryPreview.data()?.status,
        expiresAt: expiryPreview.data()?.expiresAt,
      })
    ) {
      await expireRequestIfDue(db, id);
      return NextResponse.json(
        { error: "This request has expired and can no longer be accepted." },
        { status: 400 }
      );
    }

    const attorneyRef = db.collection("users").doc(decoded.uid);
    const attorneySnap = await attorneyRef.get();

    if (!attorneySnap.exists || attorneySnap.data()?.role !== "attorney") {
      return NextResponse.json(
        { error: "Only attorneys can accept requests." },
        { status: 403 }
      );
    }

    const attorney = attorneySnap.data()!;
    const adminOverride = await isPlatformAdminToken(decoded, db);

    let connectAccountId = attorney.stripeConnectAccountId as string | undefined;
    if (!connectAccountId) {
      const account = await createRecipientAccount({
        email: String(attorney.email ?? ""),
        displayName:
          formatFullName(attorney.firstName, attorney.lastName) ||
          String(attorney.displayName ?? "Appearance attorney"),
        uid: decoded.uid,
      });
      connectAccountId = account.id;
      await attorneyRef.update({
        stripeConnectAccountId: connectAccountId,
        stripeConnectPayoutsEnabled: false,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    const attorneyPublicSnap = await db
      .collection("attorneys_public")
      .doc(decoded.uid)
      .get();

    if (!attorneyPublicSnap.exists) {
      return NextResponse.json(
        { error: "Complete your attorney profile before accepting jobs." },
        { status: 400 }
      );
    }

    const attorneyPublicData = attorneyPublicSnap.data()!;
    if (!adminOverride && !isAttorneyApproved(attorneyPublicData)) {
      return NextResponse.json(
        {
          error:
            attorneyCannotAcceptReason(attorneyPublicData) ??
            "Your account is under review.",
        },
        { status: 403 }
      );
    }

    const openRequestPreview = await requestRef.get();
    if (openRequestPreview.exists && !adminOverride) {
      const preview = openRequestPreview.data()!;
      const county = preview.county as string;
      const isRemote = Boolean(preview.isRemote);
      const covered = isRemote
        ? ((attorneyPublicData.remoteCounties as string[]) ?? []).includes(county)
        : ((attorneyPublicData.counties as string[]) ?? []).includes(county);

      if (!covered) {
        return NextResponse.json(
          {
            error: isRemote
              ? `This remote job is in ${county}. Add that county to your remote coverage on Profile to accept it.`
              : `This in-person job is in ${county}. Add that county to your in-person coverage on Profile to accept it.`,
          },
          { status: 400 }
        );
      }
    }

    const connectAccount = await retrieveRecipientAccount(connectAccountId);
    const payoutsReady = isStripeTransfersActive(connectAccount);
    if (payoutsReady && !attorney.stripeConnectPayoutsEnabled) {
      await attorneyRef.update({
        stripeConnectPayoutsEnabled: true,
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else if (!payoutsReady && attorney.stripeConnectPayoutsEnabled) {
      await attorneyRef.update({
        stripeConnectPayoutsEnabled: false,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    const result = await db.runTransaction(async (transaction) => {
      const requestSnap = await transaction.get(requestRef);

      if (!requestSnap.exists) {
        throw new Error("Request not found.");
      }

      const appearanceRequest = requestSnap.data()!;

      if (appearanceRequest.status !== "open") {
        throw new Error("This request is no longer available.");
      }

      if (
        isPastExpiry({
          status: appearanceRequest.status,
          expiresAt: appearanceRequest.expiresAt,
        })
      ) {
        transaction.update(requestRef, {
          status: "expired",
          updatedAt: FieldValue.serverTimestamp(),
        });
        throw new Error("This request has expired and can no longer be accepted.");
      }

      if (appearanceRequest.firmId === decoded.uid) {
        throw new Error("You cannot accept your own request.");
      }

      const firmRef = db.collection("users").doc(appearanceRequest.firmId);
      const firmSnap = await transaction.get(firmRef);

      if (!firmSnap.exists) {
        throw new Error("Firm not found.");
      }

      const firm = firmSnap.data()!;
      const hasPaymentMethod = Boolean(
        firm.stripeCustomerId && firm.hasPaymentMethod
      );

      transaction.update(requestRef, {
        status: "processing",
        attorneyId: decoded.uid,
        attorneyName:
          formatFullName(attorney.firstName, attorney.lastName) ||
          attorney.displayName,
        acceptedAt: FieldValue.serverTimestamp(),
        awaitingFirmPayment: !hasPaymentMethod,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return {
        firmCustomerId: (firm.stripeCustomerId as string | undefined) ?? null,
        hasPaymentMethod,
        budgetCents: appearanceRequest.budgetCents as number,
        firmId: appearanceRequest.firmId as string,
        firmEmail: (firm.email as string | undefined) ?? null,
        firmName:
          (firm.firmName as string | undefined) ||
          formatFullName(firm.firstName, firm.lastName) ||
          "Firm",
      };
    });

    const notifyFirmPaymentNeeded = async (reason: "missing_card" | "card_declined") => {
      const appearanceSnap = await requestRef.get();
      const appearance = appearanceSnap.data() ?? {};
      const hearingDate =
        appearance.hearingDate?.toDate?.() ??
        (appearance.hearingDate instanceof Date
          ? appearance.hearingDate
          : new Date());
      const caseLabel = [appearance.caseNumber, appearance.caseName]
        .filter(Boolean)
        .join(" — ");
      const hearingSummary = [
        appearance.hearingType || appearance.appearanceType,
        appearance.county,
        formatDate(hearingDate),
      ]
        .filter(Boolean)
        .join(" · ");
      const { totalCents } = calculateFees(result.budgetCents);
      const attorneyName =
        formatFullName(attorney.firstName, attorney.lastName) ||
        String(attorney.displayName ?? "An attorney");

      if (result.firmEmail) {
        void sendFirmPaymentRequiredEmail({
          to: result.firmEmail,
          firmName: result.firmName,
          attorneyName,
          requestId: id,
          caseLabel: caseLabel || "appearance request",
          hearingSummary,
          totalCents:
            typeof appearance.totalCents === "number"
              ? appearance.totalCents
              : totalCents,
          reason,
        });
      }

      void sendOpsEventEmail({
        type: "payment_made",
        subject:
          reason === "card_declined"
            ? `Firm card declined after accept — ${id}`
            : `Firm payment needed after accept — ${id}`,
        lines: [
          ["requestId", id],
          ["firmId", result.firmId],
          ["attorneyId", decoded.uid],
          ["firmEmail", result.firmEmail],
          ["reason", reason],
        ],
      });
    };

    if (!result.hasPaymentMethod || !result.firmCustomerId) {
      await notifyFirmPaymentNeeded("missing_card");

      return NextResponse.json({
        success: true,
        status: "awaiting_firm_payment",
        code: "FIRM_PAYMENT_REQUIRED",
        payoutsSetupNeeded: !payoutsReady,
        message:
          "You're locked on this job. The firm must save a card to complete the match — we'll notify them.",
      });
    }

    const charged = await chargeLockedAppearanceRequest({
      db,
      requestId: id,
      firmCustomerId: result.firmCustomerId,
      firmId: result.firmId,
      attorneyId: decoded.uid,
      connectAccountId,
      budgetCents: result.budgetCents,
      payoutsReady,
      idempotencyKey: `accept-${id}-${decoded.uid}`,
      source: "accept_api",
    });

    if (!charged.ok) {
      if (charged.keepLock || charged.code === FIRM_PAYMENT_FAILED_CODE) {
        await requestRef.update({
          awaitingFirmPayment: true,
          updatedAt: FieldValue.serverTimestamp(),
        });
        await notifyFirmPaymentNeeded("card_declined");

        return NextResponse.json({
          success: true,
          status: "awaiting_firm_payment",
          code: "FIRM_PAYMENT_REQUIRED",
          payoutsSetupNeeded: !payoutsReady,
          message: charged.error,
        });
      }

      await revertIfNeeded(db, id, charged.revert);
      return NextResponse.json({ error: charged.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      paymentIntentId: charged.paymentIntentId,
      status: charged.status,
      payoutsSetupNeeded: charged.payoutsSetupNeeded,
    });
  } catch (error) {
    console.error("Accept request error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to accept request.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
