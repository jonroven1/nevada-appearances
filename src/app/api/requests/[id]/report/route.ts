import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import {
  AppearanceActionError,
  submitAppearanceReport,
} from "@/lib/appearance-report";

/** Assigned attorney submits the post-appearance report (starts payout review). */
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
    const decoded = await verifyIdToken(authHeader.slice(7));
    const body = await request.json().catch(() => ({}));
    const result = await submitAppearanceReport(getAdminDb(), id, decoded.uid, body);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    if (error instanceof AppearanceActionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Submit appearance report error:", id, error);
    return NextResponse.json(
      { error: "Failed to submit the appearance report." },
      { status: 500 }
    );
  }
}
