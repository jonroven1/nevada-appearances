"use client";

import { useEffect } from "react";
import type { User } from "firebase/auth";
import { pingAccountEvent } from "@/lib/account-events-client";
import type { UserProfile } from "@/lib/types";

const STORAGE_PREFIX = "nv-account-sync:";

/**
 * Once per browser session, let the server reconcile account notices. This
 * catches changes made outside the app (e.g. a password reset completed on
 * Firebase's page, or an email change in the Firebase console).
 */
export function AccountSessionSync({
  user,
  profile,
}: {
  user: User | null;
  profile: UserProfile | null;
}) {
  const uid = user?.uid;
  const ready = Boolean(uid && profile?.onboardingComplete);

  useEffect(() => {
    if (!ready || !user || !uid) return;
    const key = `${STORAGE_PREFIX}${uid}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, String(Date.now()));
    } catch {
      // Storage unavailable (private mode) — still sync once per page load.
    }
    pingAccountEvent(() => user.getIdToken(), "session");
  }, [ready, uid, user]);

  return null;
}
