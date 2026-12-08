import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import { expireRequestIfDue } from "@/lib/request-lifecycle";

/** Authenticated lazy-expire for a single request (any signed-in user). */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const authHeader = _request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await verifyIdToken(authHeader.slice(7));
    const db = getAdminDb();
    const didExpire = await expireRequestIfDue(db, id);

    return NextResponse.json({
      success: true,
      status: didExpire ? "expired" : "unchanged",
    });
  } catch (error) {
    console.error("Expire request error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to expire request.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
