import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import {
  reconcileAccountNotices,
  type AccountEvent,
  type SyncAuth,
  type SyncDb,
} from "@/lib/account-sync";

const EVENTS: AccountEvent[] = ["welcome", "profile_updated", "password_changed", "session"];

/**
 * Client ping after an account change made in the browser (onboarding,
 * profile save, password change) and once per signed-in session. The server
 * decides what changed from Auth + Firestore; the body only names the event.
 */
export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let uid: string;
  try {
    uid = (await verifyIdToken(authHeader.slice(7))).uid;
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { event?: string };
  const event = EVENTS.find((e) => e === body.event);
  if (!event) {
    return NextResponse.json({ error: "Invalid event." }, { status: 400 });
  }

  try {
    const result = await reconcileAccountNotices({
      db: getAdminDb() as unknown as SyncDb,
      auth: getAdminAuth() as unknown as SyncAuth,
      uid,
      event,
    });
    return NextResponse.json({ ok: true, sent: result.sent });
  } catch (error) {
    // Notices are best-effort; the account change already succeeded.
    console.error(`[account-email] reconcile failed uid=${uid} event=${event}`, error);
    return NextResponse.json({ ok: false });
  }
}
