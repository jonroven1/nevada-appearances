"use client";

import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { Logo } from "@/components/brand/Logo";
import { isPlatformAdminProfile } from "@/lib/admin-client";
import { Button } from "@/components/ui/Button";
import { RoleBadge } from "@/components/ui/RoleBadge";

export function Header() {
  const { user, profile, logout } = useAuth();

  return (
    <header className="site-header border-b border-navy-100 bg-white native:h-[calc(2.75rem+env(safe-area-inset-top))] native:pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 native:h-full native:flex-nowrap native:justify-center native:py-0">
        <Link
          href={
            user
              ? profile?.onboardingComplete
                ? "/dashboard"
                : "/onboarding"
              : "/"
          }
          className="min-w-0 shrink-0"
          aria-label="Nevada Appearances home"
        >
          <Logo priority className="h-7 w-auto sm:h-9 native:block native:h-6" />
        </Link>
        {/* In the iOS app these links live in the bottom tab bar (AppTabBar). */}
        <nav className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-2 native:hidden">
          {user ? (
            <>
              {profile?.role && profile.onboardingComplete && (
                <RoleBadge role={profile.role} />
              )}
              {profile?.onboardingComplete ? (
                <Link href="/dashboard" className="text-sm text-navy-700 hover:text-navy-900">
                  Dashboard
                </Link>
              ) : (
                <Link href="/onboarding" className="text-sm text-navy-700 hover:text-navy-900">
                  Complete setup
                </Link>
              )}
              {profile?.onboardingComplete && (
                <>
                  {profile.role === "firm" ? (
                    <Link href="/account" className="text-sm text-navy-700 hover:text-navy-900">
                      Account
                    </Link>
                  ) : (
                    <Link href="/profile" className="text-sm text-navy-700 hover:text-navy-900">
                      Profile
                    </Link>
                  )}
                  {profile.role === "attorney" && (
                    <Link href="/earnings" className="text-sm text-navy-700 hover:text-navy-900">
                      Earnings
                    </Link>
                  )}
                  {isPlatformAdminProfile(profile) && (
                    <Link href="/admin" className="text-sm font-medium text-amber-800 hover:text-amber-900">
                      Admin
                    </Link>
                  )}
                  {profile.role === "firm" && (
                    <Link href="/requests/new">
                      <Button size="sm">New Request</Button>
                    </Link>
                  )}
                </>
              )}
              <Button variant="ghost" size="sm" onClick={() => logout()}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/courtroom-directory"
                className="hidden text-sm text-navy-700 hover:text-navy-900 sm:inline"
              >
                Courtroom directory
              </Link>
              <Link
                href="/appearance-attorney-jobs"
                className="hidden text-sm text-navy-700 hover:text-navy-900 md:inline"
              >
                Attorney jobs
              </Link>
              <Link href="/login" className="text-sm text-navy-700 hover:text-navy-900">
                Sign in
              </Link>
              <Link
                href="/signup?role=attorney"
                className="hidden text-sm text-navy-700 hover:text-navy-900 sm:inline"
              >
                Join as counsel
              </Link>
              <Link href="/signup?role=firm">
                <Button size="sm">Hire coverage</Button>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
