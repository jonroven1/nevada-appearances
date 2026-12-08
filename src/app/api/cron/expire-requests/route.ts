import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { expireDueOpenRequests } from "@/lib/request-lifecycle";

function authorizeCron(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;

  const auth = request.headers.get("Authorization");
  if (auth === `Bearer ${secret}`) return true;

  const headerSecret = request.headers.get("x-cron-secret");
  return headerSecret === secret;
}

/**
 * Batch-expire open requests past expiresAt.
 * Call from Cloud Scheduler / cron with Authorization: Bearer $CRON_SECRET.
 */
export async function POST(request: NextRequest) {
  if (!authorizeCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const db = getAdminDb();
    const result = await expireDueOpenRequests(db, { limit: 200 });
    return NextResponse.json({
      success: true,
      expired: result.expiredIds.length,
      scanned: result.scanned,
      expiredIds: result.expiredIds,
    });
  } catch (error) {
    console.error("Cron expire-requests error:", error);
    return NextResponse.json(
      { error: "Failed to expire requests." },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
