import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import { isSmsConfigured, sendOptInConfirmationSms } from "@/lib/sms";

function tsMillis(value: unknown): number {
  if (
    value &&
    typeof value === "object" &&
    "toMillis" in value &&
    typeof (value as { toMillis: () => number }).toMillis === "function"
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

/**
 * Send the one-time SMS opt-in confirmation after an attorney opts in.
 * Idempotent per opt-in: skips if already confirmed for the current smsConsentAt.
 */
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = await verifyIdToken(authHeader.slice("Bearer ".length));
    if (!token?.uid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isSmsConfigured()) {
      return NextResponse.json({ sent: false, skipped: "Twilio not configured" });
    }

    const db = getAdminDb();
    const userRef = db.collection("users").doc(token.uid);
    const snap = await userRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const user = snap.data()!;
    if (user.role !== "attorney") {
      return NextResponse.json({ error: "Attorneys only" }, { status: 403 });
    }
    if (user.smsAlertsEnabled !== true) {
      return NextResponse.json({ sent: false, skipped: "Not opted in" });
    }

    const phone = String(user.phone ?? "").trim();
    if (!phone) {
      return NextResponse.json({ sent: false, skipped: "No phone" });
    }

    const confirmSentAt = tsMillis(user.smsOptInConfirmSentAt);
    const consentAt = tsMillis(user.smsConsentAt);
    if (confirmSentAt > 0 && confirmSentAt >= consentAt) {
      return NextResponse.json({ sent: false, skipped: "Already confirmed" });
    }

    const result = await sendOptInConfirmationSms({ to: phone });
    if (result.sent) {
      await userRef.update({
        smsOptInConfirmSentAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      console.info("SMS opt-in confirmation sent", {
        uid: token.uid,
        phoneLast4: phone.slice(-4),
      });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("SMS opt-in confirm failed", error);
    return NextResponse.json(
      { error: "Failed to send confirmation" },
      { status: 500 }
    );
  }
}
