"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { peekOnboardingRole } from "@/lib/onboarding-role";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-navy-600">
        Loading...
      </div>
    );
  }

  return <>{children}</>;
}

export function RequireOnboarding({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user && (!profile || !profile.onboardingComplete)) {
      const role = profile?.role ?? peekOnboardingRole() ?? "firm";
      router.replace(`/onboarding?role=${role}`);
    }
  }, [profile, loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-navy-600">
        Loading...
      </div>
    );
  }

  if (!profile?.onboardingComplete) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-navy-600">
        Redirecting to setup...
      </div>
    );
  }

  return <>{children}</>;
}
