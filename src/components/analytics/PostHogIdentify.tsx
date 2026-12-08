"use client";

import { useEffect, useRef } from "react";
import type { User } from "firebase/auth";
import { isPlatformAdminProfile } from "@/lib/admin-client";
import {
  identifyAnalyticsUser,
  isAnalyticsIdentified,
  resetAnalyticsIdentity,
} from "@/lib/analytics";
import type { UserProfile } from "@/lib/types";

export function PostHogIdentify({
  user,
  profile,
  loading,
}: {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
}) {
  const identified = useRef(false);

  useEffect(() => {
    if (loading) return;

    if (user) {
      identifyAnalyticsUser({
        uid: user.uid,
        email: user.email,
        role: profile?.role,
        isAdmin: isPlatformAdminProfile(profile),
        onboardingComplete: profile?.onboardingComplete,
      });
      identified.current = true;
      return;
    }

    // Logged out: clear the PostHog identity (only if a user was identified,
    // so anonymous visitors are not reset on every signed-out load). The
    // persisted check covers sign-outs followed by a full page load.
    if (identified.current || isAnalyticsIdentified()) {
      resetAnalyticsIdentity();
      identified.current = false;
    }
  }, [user, profile, loading]);

  return null;
}
