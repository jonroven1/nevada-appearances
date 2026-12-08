import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import { isPlatformAdminToken } from "@/lib/admin";
import {
  AppearanceActionError,
  flagPayoutDispute,
} from "@/lib/appearance-report";

/** Hiring firm (or platform admin) flags a no-show / dispute before payout release. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const db = getAdminDb();
    const decoded = await verifyIdToken(authHeader.slice(7));
    const body = (await request.json().catch(() => ({}))) as {
      type?: unknown;
      reason?: unknown;
    };

    const snap = await db.collection("appearance_requests").doc(id).get();
    const isFirm = snap.exists && snap.data()?.firmId === decoded.uid;
    const actor = isFirm
      ? "firm"
      : (await isPlatformAdminToken(decoded, db))
        ? "admin"
        : null;
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const result = await flagPayoutDispute(db, id, {
      actor,
      uid: decoded.uid,
      type: body.type,
      reason: body.reason,
    });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    if (error instanceof AppearanceActionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Flag dispute error:", id, error);
    return NextResponse.json({ error: "Failed to flag this appearance." }, { status: 500 });
  }
}
