"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { consumeOnboardingRole } from "@/lib/onboarding-role";

export function usePostAuthRedirect(defaultPath = "/dashboard") {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading || !user) return;

    if (!profile?.onboardingComplete) {
      if (pathname.startsWith("/onboarding")) return;

      const role = profile?.role ?? consumeOnboardingRole();
      router.replace(`/onboarding?role=${role}`);
      return;
    }

    if (pathname === "/login" || pathname === "/signup") {
      router.replace(defaultPath);
    }
  }, [user, profile, loading, router, defaultPath, pathname]);
}
