import { createHash } from "node:crypto";
import {
  buildPasswordResetRequestedNotice,
  deliverAccountEmail,
} from "@/lib/account-notices";
import { appUrl } from "@/lib/email";
import { renderBrandedEmail } from "@/lib/email-layout";

export const PASSWORD_RESET_THROTTLE_COLLECTION = "password_reset_throttle";

export const RESET_POLICY = {
  windowMs: 60 * 60 * 1000,
  /** Reset-link emails per account per window. */
  maxResetEmailsPerWindow: 5,
  /** At most one "reset requested" notice per account in this period. */
  noticeCooldownMs: 15 * 60 * 1000,
  /** Requests per client IP per window before we silently drop them. */
  maxRequestsPerIpPerWindow: 20,
  /** Throttle docs carry expiresAt for an optional Firestore TTL policy. */
  docTtlMs: 24 * 60 * 60 * 1000,
} as const;

export type ResetPolicy = typeof RESET_POLICY;

export type EmailThrottleState = {
  windowStart: number;
  resetEmailsSent: number;
  lastNoticeAt: number | null;
  /** Requests not yet covered by a notice (rolled into the next one). */
  pendingAttempts: number;
  pendingSince: number | null;
};

export type ResetDecision = {
  sendReset: boolean;
  sendNotice: boolean;
  noticeAttempts: number;
  noticeSince: number | null;
  next: EmailThrottleState;
};

/** Pure throttle for one account: caps reset emails and dedupes notices. */
export function evaluateResetAttempt(
  state: EmailThrottleState | undefined,
  now: number,
  policy: Pick<ResetPolicy, "windowMs" | "maxResetEmailsPerWindow" | "noticeCooldownMs"> = RESET_POLICY
): ResetDecision {
  const windowExpired = !state || now - state.windowStart >= policy.windowMs;
  const next: EmailThrottleState = {
    windowStart: windowExpired ? now : state.windowStart,
    resetEmailsSent: windowExpired ? 0 : state.resetEmailsSent,
    lastNoticeAt: state?.lastNoticeAt ?? null,
    pendingAttempts: (state?.pendingAttempts ?? 0) + 1,
    pendingSince: state?.pendingSince ?? now,
  };

  const sendReset = next.resetEmailsSent < policy.maxResetEmailsPerWindow;
  if (sendReset) next.resetEmailsSent += 1;

  const sendNotice =
    next.lastNoticeAt === null || now - next.lastNoticeAt >= policy.noticeCooldownMs;
  const noticeAttempts = next.pendingAttempts;
  const noticeSince = next.pendingSince;
  if (sendNotice) {
    next.lastNoticeAt = now;
    next.pendingAttempts = 0;
    next.pendingSince = null;
  }

  return { sendReset, sendNotice, noticeAttempts, noticeSince, next };
}

export type IpThrottleState = { windowStart: number; count: number };

export function evaluateIpAttempt(
  state: IpThrottleState | undefined,
  now: number,
  policy: Pick<ResetPolicy, "windowMs" | "maxRequestsPerIpPerWindow"> = RESET_POLICY
): { allowed: boolean; next: IpThrottleState } {
  const fresh = !state || now - state.windowStart >= policy.windowMs;
  const next = fresh ? { windowStart: now, count: 1 } : { ...state, count: state.count + 1 };
  return { allowed: next.count <= policy.maxRequestsPerIpPerWindow, next };
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length < 3 || email.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export function throttleKey(kind: "email" | "ip", value: string): string {
  return `${kind}_${createHash("sha256").update(value).digest("hex")}`;
}

type Data = Record<string, unknown>;
type DocSnap = { exists: boolean; data(): Data | undefined };
type DocRef = { get(): Promise<DocSnap> };
type Tx = {
  get(ref: DocRef): Promise<DocSnap>;
  set(ref: DocRef, data: Data, options?: { merge?: boolean }): unknown;
};
export type ResetDb = {
  collection(name: string): { doc(id: string): DocRef };
  runTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
};
export type ResetAuth = {
  getUserByEmail(email: string): Promise<{ uid: string; email?: string }>;
};

export type PasswordResetOutcome =
  | "invalid_email"
  | "ip_throttled"
  | "no_account"
  | "handled";

/**
 * Handle one "forgot password" request. Callers must respond to the client
 * identically regardless of the outcome so account existence never leaks.
 */
export async function handlePasswordResetRequest(input: {
  db: ResetDb;
  auth: ResetAuth;
  email: unknown;
  ip: string | null;
  now?: number;
  sendResetEmail: (email: string) => Promise<void>;
  policy?: ResetPolicy;
}): Promise<{ outcome: PasswordResetOutcome; resetSent?: boolean; noticeSent?: boolean }> {
  const policy = input.policy ?? RESET_POLICY;
  const now = input.now ?? Date.now();
  const email = normalizeEmail(input.email);
  if (!email) return { outcome: "invalid_email" };

  const throttle = input.db.collection(PASSWORD_RESET_THROTTLE_COLLECTION);
  const expiresAt = new Date(now + policy.docTtlMs);

  if (input.ip) {
    const ipRef = throttle.doc(throttleKey("ip", input.ip));
    const allowed = await input.db.runTransaction(async (tx) => {
      const snap = await tx.get(ipRef);
      const decision = evaluateIpAttempt(
        snap.exists ? (snap.data() as IpThrottleState) : undefined,
        now,
        policy
      );
      tx.set(ipRef, { ...decision.next, expiresAt });
      return decision.allowed;
    });
    if (!allowed) return { outcome: "ip_throttled" };
  }

  let account: { uid: string; email?: string };
  try {
    account = await input.auth.getUserByEmail(email);
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    if (code === "auth/user-not-found") return { outcome: "no_account" };
    throw err;
  }
  const accountEmail = account.email || email;

  const emailRef = throttle.doc(throttleKey("email", accountEmail.toLowerCase()));
  const decision = await input.db.runTransaction(async (tx) => {
    const snap = await tx.get(emailRef);
    const result = evaluateResetAttempt(
      snap.exists ? (snap.data() as EmailThrottleState) : undefined,
      now,
      policy
    );
    tx.set(emailRef, { ...result.next, expiresAt });
    return result;
  });

  let resetSent = false;
  if (decision.sendReset) {
    try {
      await input.sendResetEmail(accountEmail);
      resetSent = true;
    } catch (err) {
      console.error(`[password-reset] reset email failed uid=${account.uid}`, err);
    }
  }

  let noticeSent = false;
  if (decision.sendNotice) {
    let firstName = "";
    try {
      const userSnap = await input.db.collection("users").doc(account.uid).get();
      const value = userSnap.data()?.firstName;
      firstName = typeof value === "string" ? value : "";
    } catch {
      // Greeting falls back to "Hi there".
    }
    noticeSent = await deliverAccountEmail(
      accountEmail,
      buildPasswordResetRequestedNotice({
        firstName,
        occurredAt: new Date(now),
        attempts: decision.noticeAttempts,
        windowStartedAt:
          decision.noticeAttempts > 1 && decision.noticeSince !== null
            ? new Date(decision.noticeSince)
            : undefined,
      }),
      `password_reset_requested uid=${account.uid}`
    );
  }

  return { outcome: "handled", resetSent, noticeSent };
}

/**
 * Ask Firebase Auth to send its own reset email, so this server never sees
 * the reset code. Falls back to an Admin-generated link mailed from info@ if
 * the Identity Toolkit call is unavailable.
 */
export async function sendFirebasePasswordResetEmail(
  email: string,
  deps: {
    generatePasswordResetLink: (email: string) => Promise<string>;
    fetchImpl?: typeof fetch;
  }
): Promise<void> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const doFetch = deps.fetchImpl ?? fetch;
  if (apiKey) {
    try {
      const res = await doFetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            // Browser API keys are often HTTP-referrer restricted.
            Referer: `${appUrl()}/`,
          },
          body: JSON.stringify({ requestType: "PASSWORD_RESET", email }),
        }
      );
      if (res.ok) return;
      const body = await res.text();
      console.error(`[password-reset] sendOobCode ${res.status}: ${body.slice(0, 200)}`);
    } catch (err) {
      console.error("[password-reset] sendOobCode failed", err);
    }
  }

  const link = await deps.generatePasswordResetLink(email);
  const sent = await deliverAccountEmail(
    email,
    {
      subject: "Reset your Nevada Appearances password",
      email: renderBrandedEmail({
        greeting: "Hi there,",
        blocks: [
          {
            type: "paragraph",
            text: "Use the button below to choose a new password for your Nevada Appearances account. The link expires in about an hour and can only be used once.",
          },
          {
            type: "paragraph",
            text: "If you didn't ask to reset your password, ignore this email — your password won't change.",
          },
        ],
        cta: { label: "Reset password", url: link },
      }),
    },
    "password_reset_link_fallback"
  );
  if (!sent) throw new Error("Password reset email could not be sent.");
}
