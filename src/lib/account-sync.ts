import {
  buildCoverageUpdatedNotice,
  buildEmailChangedNotice,
  buildPasswordChangedNotice,
  buildProfileUpdatedNotice,
  buildRoleChangedNotice,
  buildWelcomeEmail,
  deliverAccountEmail,
  type ChangeRow,
} from "@/lib/account-notices";
import { ROLE_COPY } from "@/lib/constants";
import type { UserRole } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";

/**
 * Server-only record of the last account state we notified about. Profile and
 * coverage edits are written straight from the browser, so notices are
 * computed by diffing Firestore against this snapshot — clients only ping.
 */
export const ACCOUNT_NOTICE_STATE_COLLECTION = "account_notice_state";

/** Accept a password-change claim only if Auth shows it happened this recently. */
export const PASSWORD_CHANGE_RECENT_MS = 15 * 60 * 1000;
/** Session fallback for a welcome email the onboarding ping failed to send. */
export const WELCOME_FALLBACK_MAX_AGE_MS = 48 * 60 * 60 * 1000;
const WELCOME_CLAIM_TTL_MS = 10 * 60 * 1000;

export type AccountSnapshot = {
  email: string;
  role: string;
  profile: Record<string, string>;
  counties: string[];
  remoteCounties: string[];
};

export type NoticeState = {
  snapshot?: AccountSnapshot;
  passwordValidSince?: number;
  welcomeSentAt?: number | null;
  welcomeClaimedAt?: number | null;
};

export type AccountEvent = "welcome" | "profile_updated" | "password_changed" | "session";

type Data = Record<string, unknown>;

type DocSnap = { exists: boolean; data(): Data | undefined };
type DocRef = {
  get(): Promise<DocSnap>;
  set(data: Data, options?: { merge?: boolean }): Promise<unknown>;
  update(data: Data): Promise<unknown>;
};
type Tx = {
  get(ref: DocRef): Promise<DocSnap>;
  set(ref: DocRef, data: Data, options?: { merge?: boolean }): unknown;
};
export type SyncDb = {
  collection(name: string): { doc(id: string): DocRef };
  runTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
};
export type SyncAuthUser = {
  email?: string;
  tokensValidAfterTime?: string;
  providerData: Array<{ providerId: string }>;
};
export type SyncAuth = { getUser(uid: string): Promise<SyncAuthUser> };

type ProfileField = {
  key: string;
  label: string;
  source: "user" | "attorney";
  /** Show "Updated" instead of the values (long free text). */
  summaryOnly?: boolean;
  roles?: UserRole[];
  format?: (value: unknown) => string;
};

const asText = (value: unknown): string => {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  return "";
};

const asList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string" && v.trim() !== "").map((v) => v.trim())
    : [];

export const TRACKED_PROFILE_FIELDS: ProfileField[] = [
  { key: "firstName", label: "First name", source: "user" },
  { key: "lastName", label: "Last name", source: "user" },
  { key: "firmName", label: "Firm name", source: "user", roles: ["firm"] },
  { key: "phone", label: "Phone", source: "user" },
  { key: "address", label: "Address", source: "user" },
  { key: "city", label: "City", source: "user" },
  { key: "state", label: "State", source: "user" },
  { key: "zip", label: "ZIP code", source: "user" },
  { key: "website", label: "Website", source: "user" },
  { key: "barNumber", label: "State Bar number", source: "user" },
  {
    key: "smsAlertsEnabled",
    label: "Text (SMS) job alerts",
    source: "user",
    roles: ["attorney"],
    format: (v) => (v === true ? "On" : "Off"),
  },
  {
    key: "practiceAreas",
    label: "Practice area",
    source: "attorney",
    roles: ["attorney"],
    format: (v) => asList(v).join(", "),
  },
  {
    key: "courts",
    label: "Courts",
    source: "attorney",
    roles: ["attorney"],
    format: (v) => asList(v).join(", "),
  },
  {
    key: "appearanceFee",
    label: "Default appearance fee",
    source: "attorney",
    roles: ["attorney"],
    format: (v) => (typeof v === "number" ? formatCurrency(v) : ""),
  },
  { key: "bio", label: "Bio", source: "attorney", roles: ["attorney"], summaryOnly: true },
];

export function buildAccountSnapshot(input: {
  authEmail: string;
  user: Data;
  attorney: Data | null;
}): AccountSnapshot {
  const role = asText(input.user.role);
  const profile: Record<string, string> = {};
  for (const field of TRACKED_PROFILE_FIELDS) {
    if (field.roles && !field.roles.includes(role as UserRole)) continue;
    const source = field.source === "user" ? input.user : input.attorney;
    if (!source) continue;
    profile[field.key] = (field.format ?? asText)(source[field.key]);
  }
  return {
    email: input.authEmail.trim(),
    role,
    profile,
    counties: role === "attorney" ? asList(input.attorney?.counties).sort() : [],
    remoteCounties:
      role === "attorney" ? asList(input.attorney?.remoteCounties).sort() : [],
  };
}

function countyRows(label: string, before: string[], after: string[]): ChangeRow[] {
  const prev = new Set(before);
  const next = new Set(after);
  const added = after.filter((c) => !prev.has(c));
  const removed = before.filter((c) => !next.has(c));
  if (added.length === 0 && removed.length === 0) return [];
  const rows: ChangeRow[] = [];
  if (added.length) rows.push({ label: `${label} added`, to: added.join(", ") });
  if (removed.length) rows.push({ label: `${label} removed`, to: removed.join(", ") });
  rows.push({ label: `${label} now`, to: after.length ? after.join(", ") : "None" });
  return rows;
}

export function diffAccountSnapshots(
  before: AccountSnapshot,
  after: AccountSnapshot
): { profile: ChangeRow[]; coverage: ChangeRow[]; role: ChangeRow | null } {
  const profile: ChangeRow[] = [];
  for (const field of TRACKED_PROFILE_FIELDS) {
    if (!(field.key in after.profile) && !(field.key in before.profile)) continue;
    const prev = before.profile[field.key] ?? "";
    const next = after.profile[field.key] ?? "";
    if (prev === next) continue;
    profile.push(field.summaryOnly ? { label: field.label } : { label: field.label, from: prev, to: next });
  }
  const coverage = [
    ...countyRows("In-person counties", before.counties, after.counties),
    ...countyRows("Remote counties", before.remoteCounties, after.remoteCounties),
  ];
  const role =
    before.role && after.role && before.role !== after.role
      ? { label: "Role", from: roleLabel(before.role), to: roleLabel(after.role) }
      : null;
  return { profile, coverage, role };
}

export function roleLabel(role: string): string {
  return role === "firm" || role === "attorney" ? ROLE_COPY[role].shortLabel : role;
}

function toMillis(value: unknown): number | null {
  if (typeof value === "number") return value;
  if (value && typeof value === "object" && "toMillis" in value) {
    const fn = (value as { toMillis: unknown }).toMillis;
    if (typeof fn === "function") return fn.call(value) as number;
  }
  return null;
}

function parseValidSince(user: SyncAuthUser): number | null {
  if (!user.tokensValidAfterTime) return null;
  const ms = Date.parse(user.tokensValidAfterTime);
  return Number.isFinite(ms) ? ms : null;
}

export type ReconcileResult = {
  sent: string[];
  skipped?: string;
};

/**
 * Compare the live account (Auth + Firestore) with the last notified snapshot,
 * send a notice for each real change, and store the new snapshot. Notices are
 * claimed inside a transaction before sending, so concurrent pings never
 * double-send. Never throws for delivery failures.
 */
export async function reconcileAccountNotices(input: {
  db: SyncDb;
  auth: SyncAuth;
  uid: string;
  event: AccountEvent;
  now?: number;
}): Promise<ReconcileResult> {
  const { db, auth, uid, event } = input;
  const now = input.now ?? Date.now();

  const [authUser, userSnap, attorneySnap] = await Promise.all([
    auth.getUser(uid),
    db.collection("users").doc(uid).get(),
    db.collection("attorneys_public").doc(uid).get(),
  ]);
  const user = userSnap.exists ? (userSnap.data() ?? {}) : null;
  if (!user || user.onboardingComplete !== true) {
    return { sent: [], skipped: "profile not onboarded" };
  }

  const authEmail = (authUser.email ?? asText(user.email)).trim();
  const current = buildAccountSnapshot({
    authEmail,
    user,
    attorney: attorneySnap.exists ? (attorneySnap.data() ?? {}) : null,
  });
  const validSince = parseValidSince(authUser);
  const hasPassword = authUser.providerData.some((p) => p.providerId === "password");
  const createdAt = toMillis(user.createdAt);
  const stateRef = db.collection(ACCOUNT_NOTICE_STATE_COLLECTION).doc(uid);

  const plan = await db.runTransaction(async (tx) => {
    const stateSnap = await tx.get(stateRef);
    const state = (stateSnap.exists ? stateSnap.data() : undefined) as NoticeState | undefined;
    const previous = state?.snapshot;

    const emailChanged = Boolean(
      previous?.email &&
        current.email &&
        previous.email.toLowerCase() !== current.email.toLowerCase()
    );

    let passwordChangedAt: number | null = null;
    if (hasPassword && validSince !== null && !emailChanged) {
      const stored = state?.passwordValidSince;
      if (typeof stored === "number") {
        if (validSince > stored) passwordChangedAt = validSince;
      } else if (event === "password_changed" && now - validSince <= PASSWORD_CHANGE_RECENT_MS) {
        passwordChangedAt = validSince;
      }
    }

    const diff = previous ? diffAccountSnapshots(previous, current) : null;

    const welcomeSent = Boolean(state?.welcomeSentAt);
    const claimFresh =
      typeof state?.welcomeClaimedAt === "number" &&
      now - state.welcomeClaimedAt < WELCOME_CLAIM_TTL_MS;
    const welcomeEligible =
      event === "welcome" ||
      (createdAt !== null && now - createdAt <= WELCOME_FALLBACK_MAX_AGE_MS);
    const sendWelcome = !welcomeSent && !claimFresh && welcomeEligible;

    const next: Data = {
      snapshot: current,
      updatedAt: now,
    };
    if (validSince !== null) next.passwordValidSince = validSince;
    if (sendWelcome) next.welcomeClaimedAt = now;
    tx.set(stateRef, next, { merge: true });

    return {
      previous,
      emailChanged,
      passwordChangedAt,
      diff,
      sendWelcome,
      // A first-ever profile ping for an account we never snapshotted.
      profileUpdatedWithoutBaseline: !previous && event === "profile_updated",
    };
  });

  const firstName = asText(user.firstName);
  const role = (current.role === "attorney" ? "attorney" : "firm") as UserRole;
  const occurredAt = new Date(now);
  const sent: string[] = [];
  const deliver = async (to: string, built: Parameters<typeof deliverAccountEmail>[1], label: string) => {
    if (await deliverAccountEmail(to, built, `${label} uid=${uid}`)) sent.push(label);
  };

  if (plan.sendWelcome) {
    const ok = await deliverAccountEmail(
      authEmail,
      buildWelcomeEmail({ role, firstName }),
      `welcome uid=${uid}`
    );
    if (ok) sent.push("welcome");
    try {
      await stateRef.set(
        ok ? { welcomeSentAt: now, welcomeClaimedAt: null } : { welcomeClaimedAt: null },
        { merge: true }
      );
    } catch (err) {
      console.error(`[account-email] welcome state update failed uid=${uid}`, err);
    }
  }

  if (plan.emailChanged && plan.previous) {
    const oldEmail = plan.previous.email;
    const newEmail = current.email;
    for (const recipient of ["old", "new"] as const) {
      await deliver(
        recipient === "old" ? oldEmail : newEmail,
        buildEmailChangedNotice({ firstName, oldEmail, newEmail, occurredAt, recipient }),
        `email_changed_${recipient}`
      );
    }
    if (asText(user.email).toLowerCase() !== newEmail.toLowerCase()) {
      try {
        await db.collection("users").doc(uid).update({ email: newEmail, updatedAt: occurredAt });
      } catch (err) {
        console.error(`[account-email] users.email sync failed uid=${uid}`, err);
      }
    }
  }

  if (plan.passwordChangedAt !== null) {
    await deliver(
      authEmail,
      buildPasswordChangedNotice({ firstName, occurredAt: new Date(plan.passwordChangedAt) }),
      "password_changed"
    );
  }

  if (plan.diff?.role) {
    await deliver(
      authEmail,
      buildRoleChangedNotice({
        firstName,
        fromRole: plan.diff.role.from ?? "",
        toRole: plan.diff.role.to ?? "",
        occurredAt,
      }),
      "role_changed"
    );
  }

  if (plan.diff?.profile.length || plan.profileUpdatedWithoutBaseline) {
    await deliver(
      authEmail,
      buildProfileUpdatedNotice({
        firstName,
        role,
        changes: plan.diff?.profile ?? [],
        occurredAt,
      }),
      "profile_updated"
    );
  }

  if (plan.diff?.coverage.length) {
    await deliver(
      authEmail,
      buildCoverageUpdatedNotice({ firstName, changes: plan.diff.coverage, occurredAt }),
      "coverage_updated"
    );
  }

  return { sent };
}
