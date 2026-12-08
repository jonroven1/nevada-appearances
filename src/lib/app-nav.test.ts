import { describe, expect, it } from "vitest";
import { getActiveTabId, getAppTabs, type AppNavState } from "./app-nav";

const ids = (state: AppNavState) => getAppTabs(state).map((t) => t.id);
const active = (state: AppNavState, url: string) => {
  const parsed = new URL(url, "https://example.test");
  return getActiveTabId(getAppTabs(state), parsed.pathname, parsed.searchParams);
};

const firm: AppNavState = { signedIn: true, role: "firm", onboardingComplete: true };
const attorney: AppNavState = { signedIn: true, role: "attorney", onboardingComplete: true };
const signedOut: AppNavState = { signedIn: false };

describe("getAppTabs", () => {
  it("gives signed-out visitors home, hire, sign in and sign up", () => {
    expect(ids(signedOut)).toEqual(["home", "hire", "signin", "signup"]);
  });

  it("gives firms dashboard, post, requests and account", () => {
    expect(ids(firm)).toEqual(["dashboard", "post", "requests", "account"]);
  });

  it("gives attorneys jobs, appearances, earnings and profile", () => {
    expect(ids(attorney)).toEqual(["jobs", "appearances", "earnings", "profile"]);
  });

  it("adds an Admin tab for platform admins (max five tabs)", () => {
    expect(ids({ ...firm, isAdmin: true })).toEqual([
      "dashboard",
      "post",
      "requests",
      "account",
      "admin",
    ]);
    expect(ids({ ...attorney, isAdmin: true })).toHaveLength(5);
  });

  it("sends signed-in users without onboarding to setup with a sign-out action", () => {
    const tabs = getAppTabs({ signedIn: true, role: "firm", onboardingComplete: false });
    expect(tabs.map((t) => t.id)).toEqual(["setup", "help", "signout"]);
    expect(tabs.find((t) => t.id === "signout")?.action).toBe("signout");
  });

  it("only links to existing app routes", () => {
    const hrefs = [signedOut, firm, attorney, { ...firm, isAdmin: true }]
      .flatMap((s) => getAppTabs(s))
      .flatMap((t) => (t.href ? [new URL(t.href, "https://x.test").pathname] : []));
    const known = new Set([
      "/",
      "/signup",
      "/login",
      "/dashboard",
      "/requests/new",
      "/account/requests",
      "/account",
      "/earnings",
      "/profile",
      "/admin",
    ]);
    for (const href of hrefs) expect(known.has(href)).toBe(true);
  });
});

describe("getActiveTabId", () => {
  it("highlights the signed-out tabs, preferring the role-specific signup link", () => {
    expect(active(signedOut, "/")).toBe("home");
    expect(active(signedOut, "/login")).toBe("signin");
    expect(active(signedOut, "/signup?role=firm")).toBe("hire");
    expect(active(signedOut, "/signup")).toBe("signup");
    expect(active(signedOut, "/signup?role=attorney")).toBe("signup");
    expect(active(signedOut, "/courthouse/stanley-mosk")).toBeNull();
  });

  it("separates firm post, request detail and account routes", () => {
    expect(active(firm, "/dashboard")).toBe("dashboard");
    expect(active(firm, "/requests/new")).toBe("post");
    expect(active(firm, "/requests/abc123")).toBe("requests");
    expect(active(firm, "/account/requests")).toBe("requests");
    expect(active(firm, "/account")).toBe("account");
    expect(active(firm, "/account/transactions")).toBe("account");
  });

  it("maps the attorney dashboard tabs from the query string", () => {
    expect(active(attorney, "/dashboard")).toBe("jobs");
    expect(active(attorney, "/dashboard?tab=for_you")).toBe("jobs");
    expect(active(attorney, "/dashboard?tab=upcoming")).toBe("appearances");
    expect(active(attorney, "/dashboard?tab=completed")).toBe("appearances");
    expect(active(attorney, "/earnings")).toBe("earnings");
    expect(active(attorney, "/profile/")).toBe("profile");
  });

  it("highlights Admin on nested admin pages", () => {
    expect(active({ ...attorney, isAdmin: true }, "/admin/attorney-profile?uid=1")).toBe(
      "admin"
    );
  });
});
