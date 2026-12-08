import type { Firestore } from "firebase-admin/firestore";
import type { DecodedIdToken } from "firebase-admin/auth";
import { verifyIdToken } from "@/lib/firebase/admin";

function parseList(raw?: string): string[] {
  return (raw ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

export function adminUidsFromEnv(): string[] {
  return parseList(process.env.ADMIN_UIDS);
}

export function adminEmailsFromEnv(): string[] {
  return parseList(process.env.ADMIN_EMAILS ?? "jonroven@gmail.com");
}

/** Server-side platform admin check (env list + Firestore isAdmin flag). */
export function isPlatformAdminIdentity(identity: {
  uid: string;
  email?: string | null;
  isAdmin?: boolean;
}): boolean {
  if (identity.isAdmin === true) return true;
  if (adminUidsFromEnv().includes(identity.uid)) return true;

  const email = identity.email?.toLowerCase().trim();
  if (!email) return false;

  return adminEmailsFromEnv().some(
    (adminEmail) => adminEmail.toLowerCase() === email
  );
}

export async function isPlatformAdminToken(
  decoded: DecodedIdToken,
  db: Firestore
): Promise<boolean> {
  const userSnap = await db.collection("users").doc(decoded.uid).get();
  const user = userSnap.data();

  return isPlatformAdminIdentity({
    uid: decoded.uid,
    email: decoded.email ?? (user?.email as string | undefined),
    isAdmin: user?.isAdmin as boolean | undefined,
  });
}

export async function requirePlatformAdmin(
  authHeader: string | null,
  db: Firestore
): Promise<{ decoded: DecodedIdToken } | { error: string; status: number }> {
  if (!authHeader?.startsWith("Bearer ")) {
    return { error: "Unauthorized", status: 401 };
  }

  const decoded = await verifyIdToken(authHeader.slice(7));
  const allowed = await isPlatformAdminToken(decoded, db);

  if (!allowed) {
    return { error: "Forbidden", status: 403 };
  }

  return { decoded };
}
