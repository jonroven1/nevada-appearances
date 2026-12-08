"use client";

import { getFirebaseAuth } from "@/lib/firebase/client";
import { getStoredReferrer } from "@/lib/referral";

/**
 * After sign-up, credit the referrer (if this browser arrived via `?ref=`).
 * Fire-and-forget: never blocks or fails sign-up.
 */
export async function creditReferralAfterSignup(): Promise<void> {
  try {
    const referrerId = getStoredReferrer();
    const user = getFirebaseAuth().currentUser;
    if (!referrerId || !user || referrerId === user.uid) return;

    const token = await user.getIdToken();
    await fetch("/api/referrals", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ referrerId }),
      keepalive: true,
    });
  } catch (error) {
    console.warn("Referral credit failed:", error);
  }
}
