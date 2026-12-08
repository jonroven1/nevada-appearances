/**
 * Bottom tab bar shown inside the iOS app (Capacitor shell). The tab set
 * depends on who is signed in; the desktop/web header is unaffected.
 */

import type { UserRole } from "./types";

export type AppTabIcon =
  | "home"
  | "post"
  | "signin"
  | "signup"
  | "dashboard"
  | "requests"
  | "account"
  | "jobs"
  | "appearances"
  | "earnings"
  | "profile"
  | "admin"
  | "setup"
  | "help"
  | "signout";

/**
 * A route the tab owns. `params` values must match the current query string;
 * `null` means the param must be absent.
 */
export interface AppTabMatcher {
  path: string;
  prefix?: boolean;
  params?: Record<string, string | null>;
}

export interface AppTab {
  id: string;
  label: string;
  icon: AppTabIcon;
  /** Omitted for action tabs (sign out). */
  href?: string;
  action?: "signout";
  match: AppTabMatcher[];
}

export interface AppNavState {
  signedIn: boolean;
  role?: UserRole | null;
  onboardingComplete?: boolean;
  isAdmin?: boolean;
}

const SIGNED_OUT_TABS: AppTab[] = [
  { id: "home", label: "Home", icon: "home", href: "/", match: [{ path: "/" }] },
  {
    id: "hire",
    label: "Hire coverage",
    icon: "post",
    href: "/signup?role=firm",
    match: [{ path: "/signup", params: { role: "firm" } }],
  },
  {
    id: "signin",
    label: "Sign in",
    icon: "signin",
    href: "/login",
    match: [{ path: "/login" }],
  },
  {
    id: "signup",
    label: "Sign up",
    icon: "signup",
    href: "/signup",
    match: [{ path: "/signup" }],
  },
];

const SETUP_TABS: AppTab[] = [
  {
    id: "setup",
    label: "Finish setup",
    icon: "setup",
    href: "/onboarding",
    match: [{ path: "/onboarding", prefix: true }],
  },
  { id: "help", label: "Help", icon: "help", href: "/contact", match: [{ path: "/contact" }] },
  { id: "signout", label: "Sign out", icon: "signout", action: "signout", match: [] },
];

const FIRM_TABS: AppTab[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: "dashboard",
    href: "/dashboard",
    match: [{ path: "/dashboard" }],
  },
  {
    id: "post",
    label: "Post request",
    icon: "post",
    href: "/requests/new",
    match: [{ path: "/requests/new" }],
  },
  {
    id: "requests",
    label: "My requests",
    icon: "requests",
    href: "/account/requests",
    match: [{ path: "/account/requests" }, { path: "/requests", prefix: true }],
  },
  {
    id: "account",
    label: "Account",
    icon: "account",
    href: "/account",
    match: [{ path: "/account", prefix: true }],
  },
];

const ATTORNEY_TABS: AppTab[] = [
  {
    id: "jobs",
    label: "Open jobs",
    icon: "jobs",
    href: "/dashboard",
    match: [
      { path: "/dashboard", params: { tab: null } },
      { path: "/dashboard", params: { tab: "for_you" } },
    ],
  },
  {
    id: "appearances",
    label: "Appearances",
    icon: "appearances",
    href: "/dashboard?tab=upcoming",
    match: [
      { path: "/dashboard", params: { tab: "upcoming" } },
      { path: "/dashboard", params: { tab: "completed" } },
    ],
  },
  {
    id: "earnings",
    label: "Earnings",
    icon: "earnings",
    href: "/earnings",
    match: [{ path: "/earnings" }, { path: "/onboarding/payouts" }],
  },
  {
    id: "profile",
    label: "Profile",
    icon: "profile",
    href: "/profile",
    match: [{ path: "/profile" }],
  },
];

const ADMIN_TAB: AppTab = {
  id: "admin",
  label: "Admin",
  icon: "admin",
  href: "/admin",
  match: [{ path: "/admin", prefix: true }],
};

export function getAppTabs(state: AppNavState): AppTab[] {
  if (!state.signedIn) return SIGNED_OUT_TABS;
  if (!state.onboardingComplete || !state.role) return SETUP_TABS;
  const base = state.role === "firm" ? FIRM_TABS : ATTORNEY_TABS;
  return state.isAdmin ? [...base, ADMIN_TAB] : base;
}

function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) return pathname.slice(0, -1);
  return pathname || "/";
}

type ParamsLike = Pick<URLSearchParams, "get">;

function matcherScore(m: AppTabMatcher, pathname: string, params: ParamsLike): number {
  const pathMatches =
    pathname === m.path || (m.prefix === true && pathname.startsWith(`${m.path}/`));
  if (!pathMatches) return -1;
  const conditions = Object.entries(m.params ?? {});
  for (const [key, expected] of conditions) {
    if (params.get(key) !== expected) return -1;
  }
  // Exact paths beat prefixes; query-qualified routes beat bare ones.
  return m.path.length + (pathname === m.path ? 1000 : 0) + conditions.length * 10000;
}

/** Most specific tab owning the current route, or null when none does. */
export function getActiveTabId(
  tabs: AppTab[],
  pathname: string,
  params: ParamsLike = new URLSearchParams()
): string | null {
  const path = normalizePath(pathname);
  let best: { id: string; score: number } | null = null;
  for (const tab of tabs) {
    for (const m of tab.match) {
      const score = matcherScore(m, path, params);
      if (score >= 0 && (!best || score > best.score)) best = { id: tab.id, score };
    }
  }
  return best?.id ?? null;
}
