import { createHash } from "node:crypto";
import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { getAdminApp } from "@/lib/firebase/admin";
import { formatCurrency, formatDate } from "@/lib/utils";

/**
 * Native (iOS app) push notifications via Firebase Cloud Messaging.
 *
 * Tokens live in their own admin-only collection (`push_tokens/{sha256}`) rather
 * than on `users/{uid}`, because client profile updates are validated against a
 * fixed field allow-list in firestore.rules.
 */
export const PUSH_TOKENS_COLLECTION = "push_tokens";

const MAX_TOKENS_PER_USER = 10;

export type PushPlatform = "ios" | "android";

export function pushTokenDocId(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isValidPushToken(token: unknown): token is string {
  return (
    typeof token === "string" &&
    token.length >= 20 &&
    token.length <= 4096 &&
    /^[A-Za-z0-9_:\-.]+$/.test(token)
  );
}

export async function savePushToken(
  db: Firestore,
  input: { uid: string; token: string; platform: PushPlatform }
): Promise<void> {
  await db
    .collection(PUSH_TOKENS_COLLECTION)
    .doc(pushTokenDocId(input.token))
    .set(
      {
        uid: input.uid,
        token: input.token,
        platform: input.platform,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
}

export async function deletePushToken(
  db: Firestore,
  input: { uid: string; token: string }
): Promise<void> {
  const ref = db.collection(PUSH_TOKENS_COLLECTION).doc(pushTokenDocId(input.token));
  const snap = await ref.get();
  if (snap.exists && snap.data()?.uid === input.uid) {
    await ref.delete();
  }
}

/** Removes every registered device for a user (account deletion). */
export async function deletePushTokensForUser(db: Firestore, uid: string): Promise<number> {
  const snap = await db.collection(PUSH_TOKENS_COLLECTION).where("uid", "==", uid).get();
  await Promise.all(snap.docs.map((d) => d.ref.delete()));
  return snap.size;
}

export async function getPushTokensForUser(
  db: Firestore,
  uid: string
): Promise<string[]> {
  const snap = await db
    .collection(PUSH_TOKENS_COLLECTION)
    .where("uid", "==", uid)
    .limit(MAX_TOKENS_PER_USER)
    .get();
  return snap.docs
    .map((d) => d.data().token)
    .filter((t): t is string => typeof t === "string");
}

const STALE_TOKEN_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  "messaging/invalid-argument",
]);

export function buildJobAlertPush(input: {
  county: string;
  hearingType: string;
  hearingDate: Date;
  budgetCents: number;
  requestId: string;
  isRemote: boolean;
}): { title: string; body: string; path: string } {
  const where = input.isRemote ? `${input.county} (remote)` : input.county;
  return {
    title: `New job in ${where}`,
    body: `${input.hearingType} on ${formatDate(input.hearingDate)} · ${formatCurrency(input.budgetCents)} fee`,
    path: `/requests/${input.requestId}`,
  };
}

/**
 * Send a push to every registered device for a user. Stale tokens are pruned.
 * Never throws; returns how many devices accepted the message.
 */
export async function sendPushToUser(
  db: Firestore,
  input: { uid: string; title: string; body: string; path: string }
): Promise<{ sent: number; error?: string }> {
  try {
    const tokens = await getPushTokensForUser(db, input.uid);
    if (tokens.length === 0) return { sent: 0 };

    const response = await getMessaging(getAdminApp()).sendEachForMulticast({
      tokens,
      notification: { title: input.title, body: input.body },
      data: { path: input.path },
      apns: {
        payload: { aps: { sound: "default" } },
      },
    });

    const stale: string[] = [];
    response.responses.forEach((r, i) => {
      if (!r.success && r.error && STALE_TOKEN_CODES.has(r.error.code)) {
        stale.push(tokens[i]);
      }
    });
    await Promise.all(
      stale.map((token) =>
        db.collection(PUSH_TOKENS_COLLECTION).doc(pushTokenDocId(token)).delete()
      )
    );

    return { sent: response.successCount };
  } catch (error) {
    return {
      sent: 0,
      error: error instanceof Error ? error.message : "Push send failed",
    };
  }
}
