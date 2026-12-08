import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { isPastExpiry } from "@/lib/request-expiry";

/**
 * Atomically mark a single open+past-due request as expired.
 * Returns true when this call performed the transition.
 */
export async function expireRequestIfDue(
  db: Firestore,
  requestId: string,
  now: Date = new Date()
): Promise<boolean> {
  const requestRef = db.collection("appearance_requests").doc(requestId);

  return db.runTransaction(async (transaction) => {
    const snap = await transaction.get(requestRef);
    if (!snap.exists) return false;

    const data = snap.data()!;
    if (!isPastExpiry({ status: data.status, expiresAt: data.expiresAt }, now)) {
      return false;
    }

    transaction.update(requestRef, {
      status: "expired",
      updatedAt: FieldValue.serverTimestamp(),
    });
    return true;
  });
}

/**
 * Expire open requests whose expiresAt has passed.
 * Requires composite index: status ASC, expiresAt ASC.
 */
export async function expireDueOpenRequests(
  db: Firestore,
  options: { limit?: number; now?: Date } = {}
): Promise<{ expiredIds: string[]; scanned: number }> {
  const limit = options.limit ?? 100;
  const now = options.now ?? new Date();
  const expiredIds: string[] = [];

  const snap = await db
    .collection("appearance_requests")
    .where("status", "==", "open")
    .where("expiresAt", "<=", now)
    .limit(limit)
    .get();

  for (const doc of snap.docs) {
    const didExpire = await expireRequestIfDue(db, doc.id, now);
    if (didExpire) expiredIds.push(doc.id);
  }

  return { expiredIds, scanned: snap.size };
}
