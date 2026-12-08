import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeFirestore, FakeTimestamp } from "@/lib/__fixtures__/fake-firestore";

const sendBrandedEmail = vi.fn();
vi.mock("@/lib/email", () => ({
  appUrl: () => "https://app.test",
  sendBrandedEmail: (...args: unknown[]) => sendBrandedEmail(...args),
}));

import {
  ACCOUNT_NOTICE_STATE_COLLECTION,
  buildAccountSnapshot,
  diffAccountSnapshots,
  reconcileAccountNotices,
  type SyncAuth,
  type SyncAuthUser,
  type SyncDb,
} from "@/lib/account-sync";

const NOW = Date.parse("2026-12-03T23:43:00Z");
const DAY = 24 * 60 * 60 * 1000;

function sentSubjects() {
  return sendBrandedEmail.mock.calls.map(
    (call) => `${(call[0] as { to: string }).to} | ${(call[0] as { subject: string }).subject}`
  );
}

function setup(opts: { role?: "firm" | "attorney"; createdAt?: number } = {}) {
  const db = new FakeFirestore();
  const role = opts.role ?? "attorney";
  db.seed("users/u1", {
    uid: "u1",
    email: "lee@example.com",
    role,
    firstName: "Lee",
    lastName: "Park",
    phone: "5555550100",
    firmName: role === "firm" ? "Park LLP" : undefined,
    onboardingComplete: true,
    createdAt: FakeTimestamp.fromMillis(opts.createdAt ?? NOW - 30 * DAY),
  });
  if (role === "attorney") {
    db.seed("attorneys_public/u1", {
      counties: ["Clark", "Washoe"],
      remoteCounties: [],
      practiceAreas: ["Civil"],
      courts: ["Regional Justice Center"],
      appearanceFee: 17500,
      bio: "Hello",
    });
  }
  const authUser: SyncAuthUser = {
    email: "lee@example.com",
    tokensValidAfterTime: new Date(NOW - 10 * DAY).toUTCString(),
    providerData: [{ providerId: "password" }],
  };
  const auth: SyncAuth = { getUser: async () => authUser };
  const run = (event: Parameters<typeof reconcileAccountNotices>[0]["event"], now = NOW) =>
    reconcileAccountNotices({ db: db as unknown as SyncDb, auth, uid: "u1", event, now });
  return { db, authUser, run };
}

beforeEach(() => {
  sendBrandedEmail.mockReset();
  sendBrandedEmail.mockResolvedValue({ sent: true });
});

describe("snapshot diff", () => {
  it("reports profile field and county changes separately", () => {
    const before = buildAccountSnapshot({
      authEmail: "a@x.com",
      user: { role: "attorney", firstName: "A", phone: "1" },
      attorney: { counties: ["Elko"], remoteCounties: [], appearanceFee: 10000, bio: "x" },
    });
    const after = buildAccountSnapshot({
      authEmail: "a@x.com",
      user: { role: "attorney", firstName: "B", phone: "1" },
      attorney: { counties: ["Elko", "Nye"], remoteCounties: ["Elko"], appearanceFee: 12500, bio: "y" },
    });
    const diff = diffAccountSnapshots(before, after);
    expect(diff.profile).toEqual([
      { label: "First name", from: "A", to: "B" },
      { label: "Default appearance fee", from: "$100.00", to: "$125.00" },
      { label: "Bio" },
    ]);
    expect(diff.coverage).toEqual([
      { label: "In-person counties added", to: "Nye" },
      { label: "In-person counties now", to: "Elko, Nye" },
      { label: "Remote counties added", to: "Elko" },
      { label: "Remote counties now", to: "Elko" },
    ]);
    expect(diff.role).toBeNull();
  });

  it("ignores county order", () => {
    const a = buildAccountSnapshot({ authEmail: "", user: { role: "attorney" }, attorney: { counties: ["A", "B"] } });
    const b = buildAccountSnapshot({ authEmail: "", user: { role: "attorney" }, attorney: { counties: ["B", "A"] } });
    expect(diffAccountSnapshots(a, b).coverage).toEqual([]);
  });
});

describe("reconcileAccountNotices", () => {
  it("first session for an existing account initializes silently", async () => {
    const { db, run } = setup();
    await expect(run("session")).resolves.toEqual({ sent: [] });
    expect(sendBrandedEmail).not.toHaveBeenCalled();
    expect(db.read(`${ACCOUNT_NOTICE_STATE_COLLECTION}/u1`)?.snapshot).toBeTruthy();
  });

  it("sends a role-specific welcome once, even with concurrent pings", async () => {
    const { db, run } = setup({ role: "firm", createdAt: NOW - 60_000 });
    await Promise.all([run("welcome"), run("session"), run("welcome")]);
    expect(sentSubjects()).toEqual(["lee@example.com | Welcome to Nevada Appearances"]);
    expect(sendBrandedEmail.mock.calls[0][0].email.text).toContain("Add a payment method".toUpperCase());
    expect(db.read(`${ACCOUNT_NOTICE_STATE_COLLECTION}/u1`)?.welcomeSentAt).toBe(NOW);
    await run("session", NOW + 1000);
    expect(sendBrandedEmail).toHaveBeenCalledTimes(1);
  });

  it("releases the welcome claim when sending fails so a later sync retries", async () => {
    const { run } = setup({ createdAt: NOW - 60_000 });
    sendBrandedEmail.mockResolvedValueOnce({ sent: false, error: "Resend 500" });
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(run("welcome")).resolves.toEqual({ sent: [] });
    await expect(run("session", NOW + 5000)).resolves.toEqual({ sent: ["welcome"] });
    error.mockRestore();
  });

  it("does not welcome long-standing accounts on session sync", async () => {
    const { run } = setup({ createdAt: NOW - 30 * DAY });
    await run("session");
    expect(sendBrandedEmail).not.toHaveBeenCalled();
  });

  it("emails profile and coverage changes, then nothing on a repeat ping", async () => {
    const { db, run } = setup();
    await run("session");
    db.applyUpdate("users/u1", { phone: "5555550199" });
    db.applyUpdate("attorneys_public/u1", { counties: ["Clark", "Elko"] });

    const result = await run("profile_updated", NOW + 60_000);
    expect(result.sent).toEqual(["profile_updated", "coverage_updated"]);
    const [profile, coverage] = sendBrandedEmail.mock.calls.map((c) => c[0].email.text as string);
    expect(profile).toContain("Phone: 5555550100 → 5555550199");
    expect(profile).toContain("When: Thursday, December 3, 2026 at 3:44 PM PT");
    expect(coverage).toContain("In-person counties added: Elko");
    expect(coverage).toContain("In-person counties removed: Washoe");

    await run("profile_updated", NOW + 120_000);
    expect(sendBrandedEmail).toHaveBeenCalledTimes(2);
  });

  it("notifies both old and new addresses on an email change and syncs users.email", async () => {
    const { db, authUser, run } = setup();
    await run("session");
    authUser.email = "lee.new@example.com";
    await run("session", NOW + 60_000);
    expect(sentSubjects()).toEqual([
      "lee@example.com | Your Nevada Appearances email address was changed",
      "lee.new@example.com | Your Nevada Appearances email address was changed",
    ]);
    expect(db.read("users/u1")?.email).toBe("lee.new@example.com");
  });

  it("detects a password change from Auth, including resets finished elsewhere", async () => {
    const { authUser, run } = setup();
    await run("session");
    authUser.tokensValidAfterTime = new Date(NOW + 30_000).toUTCString();
    await expect(run("session", NOW + 60_000)).resolves.toEqual({ sent: ["password_changed"] });
    await expect(run("password_changed", NOW + 70_000)).resolves.toEqual({ sent: [] });
  });

  it("trusts a first-time password_changed ping only when Auth shows a recent change", async () => {
    const stale = setup();
    await expect(stale.run("password_changed")).resolves.toEqual({ sent: [] });

    const fresh = setup();
    fresh.authUser.tokensValidAfterTime = new Date(NOW - 60_000).toUTCString();
    await expect(fresh.run("password_changed")).resolves.toEqual({ sent: ["password_changed"] });
  });

  it("skips accounts that have not finished onboarding", async () => {
    const { db, run } = setup();
    db.applyUpdate("users/u1", { onboardingComplete: false });
    await expect(run("welcome")).resolves.toMatchObject({ sent: [], skipped: "profile not onboarded" });
  });
});
