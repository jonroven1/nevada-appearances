import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { requirePlatformAdmin } from "@/lib/admin";
import {
  AppearanceActionError,
  resolvePayoutAsAdmin,
} from "@/lib/appearance-report";

/** Admin-only: release, refund, or dismiss a held / disputed attorney payout. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getAdminDb();

  try {
    const auth = await requirePlatformAdmin(request.headers.get("Authorization"), db);
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = (await request.json().catch(() => ({}))) as {
      action?: unknown;
      note?: unknown;
    };
    const result = await resolvePayoutAsAdmin(db, id, {
      action: body.action,
      note: body.note,
      adminUid: auth.decoded.uid,
    });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    if (error instanceof AppearanceActionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Admin payout action error:", id, error);
    return NextResponse.json({ error: "Failed to update payout." }, { status: 500 });
  }
}
