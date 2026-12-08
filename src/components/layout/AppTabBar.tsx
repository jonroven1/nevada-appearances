"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Briefcase,
  CalendarCheck,
  CircleHelp,
  CirclePlus,
  ClipboardList,
  House,
  LayoutDashboard,
  LogIn,
  LogOut,
  ShieldCheck,
  UserPlus,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { isPlatformAdminProfile } from "@/lib/admin-client";
import { getActiveTabId, getAppTabs, type AppTab, type AppTabIcon } from "@/lib/app-nav";
import { applyNativeAppClass, lockNativeViewport } from "@/lib/native-app";
import { cn } from "@/lib/utils";

const ICONS: Record<AppTabIcon, LucideIcon> = {
  home: House,
  post: CirclePlus,
  signin: LogIn,
  signup: UserPlus,
  dashboard: LayoutDashboard,
  requests: ClipboardList,
  account: UserRound,
  jobs: Briefcase,
  appearances: CalendarCheck,
  earnings: Wallet,
  profile: UserRound,
  admin: ShieldCheck,
  setup: ClipboardList,
  help: CircleHelp,
  signout: LogOut,
};

const itemClass = (active: boolean) =>
  cn(
    "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 pt-2 pb-1.5 text-[11px] font-medium leading-tight transition-colors",
    active ? "text-navy-900" : "text-navy-400 active:text-navy-700"
  );

function TabContent({ tab, active }: { tab: AppTab; active: boolean }) {
  const Icon = ICONS[tab.icon];
  return (
    <>
      {active && (
        <span
          aria-hidden
          className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-gold-500"
        />
      )}
      <Icon className="h-6 w-6 shrink-0" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
      <span className="w-full truncate text-center">{tab.label}</span>
    </>
  );
}

/**
 * Bottom tab bar for the iOS app. Hidden on the website by CSS (it only
 * displays under `html.native-app`), so the web header stays the main nav.
 */
export function AppTabBar() {
  const { user, profile, loading, logout } = useAuth();
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    // Backstop for the inline <head> script in case the bridge was late.
    void import("@capacitor/core").then(({ Capacitor }) => {
      if (applyNativeAppClass({ Capacitor }, document.documentElement)) {
        lockNativeViewport(document);
      }
    });
  }, []);

  const resolving = loading || (user !== null && profile === null);
  const tabs = resolving
    ? []
    : getAppTabs({
        signedIn: user !== null,
        role: profile?.role ?? null,
        onboardingComplete: profile?.onboardingComplete === true,
        isAdmin: isPlatformAdminProfile(profile),
      });
  const activeId = getActiveTabId(tabs, pathname, searchParams ?? new URLSearchParams());

  return (
    <nav
      aria-label="App navigation"
      className="app-tab-bar fixed inset-x-0 bottom-0 left-0 right-0 z-40 w-full max-w-full hidden border-t border-navy-100 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_8px_rgba(16,42,67,0.06)] backdrop-blur native:block print:hidden"
    >
      <ul className="mx-auto flex h-[var(--app-tab-bar-height)] max-w-lg items-stretch">
        {tabs.map((tab) => {
          const active = tab.id === activeId;
          return (
            <li key={tab.id} className="flex min-w-0 flex-1">
              {tab.action === "signout" ? (
                <button
                  type="button"
                  className={itemClass(false)}
                  onClick={() => {
                    void logout().then(() => router.replace("/login"));
                  }}
                >
                  <TabContent tab={tab} active={false} />
                </button>
              ) : (
                <Link
                  href={tab.href ?? "/"}
                  className={itemClass(active)}
                  aria-current={active ? "page" : undefined}
                >
                  <TabContent tab={tab} active={active} />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
