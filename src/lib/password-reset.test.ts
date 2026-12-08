import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeFirestore } from "@/lib/__fixtures__/fake-firestore";

const sendBrandedEmail = vi.fn();
vi.mock("@/lib/email", () => ({
  appUrl: () => "https://app.test",
  sendBrandedEmail: (...args: unknown[]) => sendBrandedEmail(...args),
}));

import {
  RESET_POLICY,
  evaluateIpAttempt,
  evaluateResetAttempt,
  handlePasswordResetRequest,
  normalizeEmail,
  sendFirebasePasswordResetEmail,
  type ResetAuth,
  type ResetDb,
} from "@/lib/password-reset";

const NOW = Date.parse("2026-12-03T23:43:00Z");
const MIN = 60_000;

beforeEach(() => {
  sendBrandedEmail.mockReset();
  sendBrandedEmail.mockResolvedValue({ sent: true });
});

describe("evaluateResetAttempt", () => {
  it("sends one notice per cooldown and caps reset emails per window", () => {
    let state;
    const decisions = [];
    for (let i = 0; i < 8; i++) {
      const d = evaluateResetAttempt(state, NOW + i * 1000);
      decisions.push(d);
      state = d.next;
    }
    expect(decisions.map((d) => d.sendNotice)).toEqual([true, false, false, false, false, false, false, false]);
    expect(decisions.filter((d) => d.sendReset)).toHaveLength(RESET_POLICY.maxResetEmailsPerWindow);

    const later = evaluateResetAttempt(state, NOW + 16 * MIN);
    expect(later.sendNotice).toBe(true);
    expect(later.noticeAttempts).toBe(8);
    expect(later.noticeSince).toBe(NOW + 1000);
    expect(later.sendReset).toBe(false);

    const nextWindow = evaluateResetAttempt(later.next, NOW + 61 * MIN);
    expect(nextWindow.sendReset).toBe(true);
  });
});

describe("evaluateIpAttempt", () => {
  it("blocks after the per-IP limit and resets after the window", () => {
    let state;
    let allowed = 0;
    for (let i = 0; i < 25; i++) {
      const d = evaluateIpAttempt(state, NOW);
      if (d.allowed) allowed++;
      state = d.next;
    }
    expect(allowed).toBe(RESET_POLICY.maxRequestsPerIpPerWindow);
    expect(evaluateIpAttempt(state, NOW + 61 * MIN).allowed).toBe(true);
  });
});

describe("normalizeEmail", () => {
  it("lowercases and rejects junk", () => {
    expect(normalizeEmail("  Lee@Example.COM ")).toBe("lee@example.com");
    expect(normalizeEmail("nope")).toBeNull();
    expect(normalizeEmail(42)).toBeNull();
  });
});

describe("handlePasswordResetRequest", () => {
  function setup() {
    const db = new FakeFirestore();
    db.seed("users/u1", { firstName: "Lee" });
    const auth: ResetAuth = {
      getUserByEmail: async (email) => {
        if (email === "lee@example.com") return { uid: "u1", email: "lee@example.com" };
        throw Object.assign(new Error("not found"), { code: "auth/user-not-found" });
      },
    };
    const sendResetEmail = vi.fn(async () => undefined);
    const run = (email: unknown, now = NOW, ip: string | null = "203.0.113.9") =>
      handlePasswordResetRequest({
        db: db as unknown as ResetDb,
        auth,
        email,
        ip,
        now,
        sendResetEmail,
      });
    return { db, run, sendResetEmail };
  }

  it("does nothing observable for unknown accounts", async () => {
    const { run, sendResetEmail } = setup();
    await expect(run("ghost@example.com")).resolves.toEqual({ outcome: "no_account" });
    expect(sendResetEmail).not.toHaveBeenCalled();
    expect(sendBrandedEmail).not.toHaveBeenCalled();
  });

  it("sends the reset email and a token-free notice to the account email", async () => {
    const { run, sendResetEmail } = setup();
    await expect(run(" LEE@example.com ")).resolves.toEqual({
      outcome: "handled",
      resetSent: true,
      noticeSent: true,
    });
    expect(sendResetEmail).toHaveBeenCalledWith("lee@example.com");
    const notice = sendBrandedEmail.mock.calls[0][0];
    expect(notice.to).toBe("lee@example.com");
    expect(notice.subject).toBe("Password reset requested for your Nevada Appearances account");
    expect(notice.email.text).toContain("Hi Lee,");
    expect(notice.email.text).toContain("When: Thursday, December 3, 2026 at 3:43 PM PT");
    expect(notice.email.text).not.toMatch(/https?:\/\/\S*(oobCode|reset)/i);
  });

  it("dedupes a burst into one notice and rolls the count into the next one", async () => {
    const { run, sendResetEmail } = setup();
    for (let i = 0; i < 10; i++) await run("lee@example.com", NOW + i * 1000);
    expect(sendBrandedEmail).toHaveBeenCalledTimes(1);
    expect(sendResetEmail).toHaveBeenCalledTimes(RESET_POLICY.maxResetEmailsPerWindow);

    await run("lee@example.com", NOW + 20 * MIN);
    expect(sendBrandedEmail).toHaveBeenCalledTimes(2);
    expect(sendBrandedEmail.mock.calls[1][0].email.text).toContain("Requests: 10 since");
  });

  it("still sends the notice when the reset email fails", async () => {
    const { run, sendResetEmail } = setup();
    sendResetEmail.mockRejectedValueOnce(new Error("identitytoolkit down"));
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(run("lee@example.com")).resolves.toMatchObject({ resetSent: false, noticeSent: true });
    error.mockRestore();
  });

  it("drops requests from an IP over the limit", async () => {
    const { run } = setup();
    for (let i = 0; i < RESET_POLICY.maxRequestsPerIpPerWindow; i++) {
      await run("ghost@example.com", NOW + i);
    }
    await expect(run("lee@example.com", NOW + 100)).resolves.toEqual({ outcome: "ip_throttled" });
    expect(sendBrandedEmail).not.toHaveBeenCalled();
  });

  it("ignores invalid input", async () => {
    const { run } = setup();
    await expect(run({ $gt: "" })).resolves.toEqual({ outcome: "invalid_email" });
  });
});

describe("sendFirebasePasswordResetEmail", () => {
  it("asks Identity Toolkit to send Firebase's reset email", async () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_API_KEY", "test-key");
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 200 }));
    const generatePasswordResetLink = vi.fn();
    await sendFirebasePasswordResetEmail("lee@example.com", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      generatePasswordResetLink,
    });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("accounts:sendOobCode?key=test-key");
    expect(JSON.parse(String(init.body))).toEqual({ requestType: "PASSWORD_RESET", email: "lee@example.com" });
    expect(generatePasswordResetLink).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it("falls back to an Admin-generated link mailed from info@", async () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_API_KEY", "test-key");
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await sendFirebasePasswordResetEmail("lee@example.com", {
      fetchImpl: (async () => new Response("bad", { status: 400 })) as unknown as typeof fetch,
      generatePasswordResetLink: async () => "https://auth.test/reset?oobCode=abc",
    });
    expect(sendBrandedEmail.mock.calls[0][0].subject).toBe("Reset your Nevada Appearances password");
    error.mockRestore();
    vi.unstubAllEnvs();
  });
});
