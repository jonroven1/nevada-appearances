import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import { captureServerAnalyticsEvent } from "@/lib/posthog-server";
import { isValidReferrerId } from "@/lib/referral";

/** Auth accounts older than this are treated as returning users, not new signups. */
const NEW_ACCOUNT_WINDOW_MS = 15 * 60 * 1000;

/**
 * Credit a referral after sign-up.
 *
 * Body: { referrerId }. The new user is the caller (from the ID token).
 * Writes `referrals/{newUid}` once (Admin SDK only) and sends
 * `referral_signup` to PostHog under the referrer's distinct id.
 *
 * Tracking only — no credits or rewards (see src/lib/referral.ts).
 */
export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let uid: string;
  try {
    uid = (await verifyIdToken(authHeader.slice(7))).uid;
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    referrerId?: unknown;
  } | null;
  const referrerId = body?.referrerId;
  if (!isValidReferrerId(referrerId) || referrerId === uid) {
    return NextResponse.json({ error: "Invalid referrer." }, { status: 400 });
  }

  try {
    const db = getAdminDb();
    const [referrerSnap, userSnap, authUser] = await Promise.all([
      db.collection("users").doc(referrerId).get(),
      db.collection("users").doc(uid).get(),
      getAdminAuth().getUser(uid),
    ]);

    if (!referrerSnap.exists) {
      return NextResponse.json({ credited: false, reason: "unknown_referrer" });
    }
    // Returning users who sign in again via "Continue with Google" are not new.
    // Gate on Auth creation time (covers abandoned onboarding with no users doc)
    // and on completed onboarding for defense in depth.
    const createdAtMs = Date.parse(authUser.metadata.creationTime || "");
    const isStaleAuthAccount =
      Number.isFinite(createdAtMs) && Date.now() - createdAtMs > NEW_ACCOUNT_WINDOW_MS;
    if (isStaleAuthAccount || userSnap.data()?.onboardingComplete === true) {
      return NextResponse.json({ credited: false, reason: "existing_user" });
    }

    const referralRef = db.collection("referrals").doc(uid);
    const created = await db.runTransaction(async (tx) => {
      const existing = await tx.get(referralRef);
      if (existing.exists) return false; // first referrer wins
      tx.create(referralRef, {
        referredUid: uid,
        referrerId,
        referrerRole: referrerSnap.data()?.role ?? null,
        createdAt: FieldValue.serverTimestamp(),
      });
      return true;
    });

    if (created) {
      await captureServerAnalyticsEvent({
        distinctId: referrerId,
        event: "referral_signup",
        insertId: `referral_signup:${uid}`,
        properties: {
          referred_uid: uid,
          referrer_role: referrerSnap.data()?.role ?? null,
        },
      });
    }

    return NextResponse.json({ credited: created });
  } catch (error) {
    console.error("Referral credit failed:", error);
    return NextResponse.json({ error: "Could not record referral." }, { status: 500 });
  }
}
