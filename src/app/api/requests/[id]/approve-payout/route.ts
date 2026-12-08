import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import { releaseAttorneyPayout } from "@/lib/stripe/release-attorney-payout";

/** Hiring firm approves the appearance report early, releasing the attorney fee. */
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
    const snap = await db.collection("appearance_requests").doc(id).get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }
    if (snap.data()?.firmId !== decoded.uid) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const result = await releaseAttorneyPayout(db, id, {
      trigger: "firm_approval",
      actorUid: decoded.uid,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error, code: result.code }, { status: 400 });
    }
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Approve payout error:", id, error);
    return NextResponse.json({ error: "Failed to approve payout." }, { status: 500 });
  }
}
