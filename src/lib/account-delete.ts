import type { Auth } from "firebase-admin/auth";
import type { Firestore } from "firebase-admin/firestore";
import type { Storage } from "firebase-admin/storage";
import {
  buildAccountDeletedNotice,
  deliverAccountEmail,
} from "@/lib/account-notices";
import { ACCOUNT_NOTICE_STATE_COLLECTION } from "@/lib/account-sync";
import { deletePushTokensForUser } from "@/lib/push";
import { getStripe } from "@/lib/stripe/server";

const BLOCKING_REQUEST_STATUSES = new Set(["open", "processing", "matched"]);

export type AccountDeleteBlocker = {
  requestId: string;
  status: string;
  role: "firm" | "attorney";
};

export async function findAccountDeleteBlockers(
  db: Firestore,
  uid: string
): Promise<AccountDeleteBlocker[]> {
  const blockers: AccountDeleteBlocker[] = [];

  const asFirm = await db
    .collection("appearance_requests")
    .where("firmId", "==", uid)
    .get();
  for (const doc of asFirm.docs) {
    const status = String(doc.data().status ?? "");
    if (BLOCKING_REQUEST_STATUSES.has(status)) {
      blockers.push({ requestId: doc.id, status, role: "firm" });
    }
  }

  const asAttorney = await db
    .collection("appearance_requests")
    .where("attorneyId", "==", uid)
    .get();
  for (const doc of asAttorney.docs) {
    const status = String(doc.data().status ?? "");
    if (status === "matched" || status === "processing") {
      blockers.push({ requestId: doc.id, status, role: "attorney" });
    }
  }

  return blockers;
}

async function deleteStoragePrefix(storage: Storage, prefix: string) {
  const bucket = storage.bucket();
  const [files] = await bucket.getFiles({ prefix });
  await Promise.all(files.map((file) => file.delete({ ignoreNotFound: true })));
}

/**
 * Deletes Auth user, Firestore profile docs, public profiles, storage, push
 * tokens, the Stripe Customer, and optionally the Stripe Connect account.
 * Stripe and push cleanup are best effort. Refuses if active appearances exist.
 */
export async function deleteUserAccount(input: {
  db: Firestore;
  auth: Auth;
  storage: Storage;
  uid: string;
  closeStripeConnect?: boolean;
}): Promise<{ emailSent: boolean }> {
  const { db, auth, storage, uid, closeStripeConnect = true } = input;

  const blockers = await findAccountDeleteBlockers(db, uid);
  if (blockers.length > 0) {
    const sample = blockers
      .slice(0, 3)
      .map((b) => `${b.requestId} (${b.status})`)
      .join(", ");
    throw new Error(
      `Cannot delete account while you have active appearances: ${sample}. Cancel or complete them first.`
    );
  }

  const userRef = db.collection("users").doc(uid);
  const userSnap = await userRef.get();
  const userData = userSnap.data() ?? {};
  const email = typeof userData.email === "string" ? userData.email : null;
  const firstName =
    typeof userData.firstName === "string" ? userData.firstName : undefined;
  const connectId =
    typeof userData.stripeConnectAccountId === "string"
      ? userData.stripeConnectAccountId
      : null;
  const customerId =
    typeof userData.stripeCustomerId === "string" ? userData.stripeCustomerId : null;

  await Promise.all([
    db.collection("attorneys_public").doc(uid).delete().catch(() => undefined),
    db.collection("firms_public").doc(uid).delete().catch(() => undefined),
    db
      .collection("attorney_signup_review")
      .doc(uid)
      .delete()
      .catch(() => undefined),
  ]);

  await deleteStoragePrefix(storage, `uploads/${uid}/`);
  await deleteStoragePrefix(storage, `bar-records/${uid}/`);

  if (userSnap.exists) {
    await userRef.delete();
  }

  if (closeStripeConnect && connectId) {
    try {
      const stripe = getStripe();
      await stripe.accounts.del(connectId);
    } catch (err) {
      console.warn("Stripe Connect delete failed (continuing):", err);
    }
  }

  // Deleting the Customer removes saved cards and the name/email Stripe holds.
  // Past charges and PaymentIntents survive it and can still be refunded, and
  // deletion is blocked while any request could still charge this customer.
  if (customerId) {
    try {
      await getStripe().customers.del(customerId);
    } catch (err) {
      console.warn(`Stripe customer delete failed for uid=${uid} (continuing):`, err);
    }
  }

  try {
    await deletePushTokensForUser(db, uid);
  } catch (err) {
    console.warn(`Push token cleanup failed for uid=${uid} (continuing):`, err);
  }

  await auth.deleteUser(uid);

  await db
    .collection(ACCOUNT_NOTICE_STATE_COLLECTION)
    .doc(uid)
    .delete()
    .catch(() => undefined);

  const emailSent = email
    ? await deliverAccountEmail(
        email,
        buildAccountDeletedNotice({ firstName, occurredAt: new Date() }),
        `account_deleted uid=${uid}`
      )
    : false;

  return { emailSent };
}
