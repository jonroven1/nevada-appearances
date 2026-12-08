import { NextRequest, NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { requirePlatformAdmin } from "@/lib/admin";
import {
  isEmailConfigured,
  sendJobAlertEmail,
  sendOpsEventEmail,
} from "@/lib/email";
import { isAttorneyApproved } from "@/lib/attorney-verification";

const MAX_ALERTS = 50;

/** Admin-only: re-send county-matched job alert emails (ignores alertsSentAt). */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getAdminDb();

  try {
    const auth = await requirePlatformAdmin(
      request.headers.get("Authorization"),
      db
    );
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const requestRef = db.collection("appearance_requests").doc(id);
    const requestSnap = await requestRef.get();

    if (!requestSnap.exists) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }

    const appearance = requestSnap.data()!;

    if (appearance.status !== "open") {
      return NextResponse.json(
        { error: "Only open requests can trigger alerts." },
        { status: 400 }
      );
    }

    if (!isEmailConfigured()) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "Email not configured (set RESEND_API_KEY and EMAIL_FROM).",
        notified: 0,
      });
    }

    const county = appearance.county as string;
    const isRemote = Boolean(appearance.isRemote);
    const field = isRemote ? "remoteCounties" : "counties";

    const attorneySnaps = await db
      .collection("attorneys_public")
      .where(field, "array-contains", county)
      .limit(MAX_ALERTS)
      .get();

    const hearingRaw = appearance.hearingDate;
    const hearingDate =
      hearingRaw instanceof Timestamp
        ? hearingRaw.toDate()
        : hearingRaw?.toDate?.()
          ? hearingRaw.toDate()
          : new Date(hearingRaw);

    let notified = 0;
    const errors: string[] = [];

    for (const attorneyDoc of attorneySnaps.docs) {
      const attorney = attorneyDoc.data();
      if (!isAttorneyApproved(attorney)) continue;
      const userSnap = await db.collection("users").doc(attorneyDoc.id).get();
      if (!userSnap.exists) continue;
      const user = userSnap.data()!;
      if (user.role !== "attorney") continue;
      if (user.emailAlertsEnabled === false) continue;

      const email = (user.email as string | undefined)?.trim();
      if (!email) continue;

      const result = await sendJobAlertEmail({
        to: email,
        attorneyFirstName: (attorney.firstName as string) || "counsel",
        requestId: id,
        county,
        court: (appearance.court as string) || "Court",
        hearingType: (appearance.hearingType as string) || "Appearance",
        hearingDate,
        budgetCents: (appearance.budgetCents as number) || 0,
        isRemote,
      });

      if (result.sent) notified += 1;
      else if (result.error) errors.push(`${email}: ${result.error}`);
    }

    await requestRef.update({
      alertsSentAt: FieldValue.serverTimestamp(),
      alertsNotifiedCount: notified,
      updatedAt: FieldValue.serverTimestamp(),
    });

    void sendOpsEventEmail({
      type: "notification_sent",
      subject: `Job alerts re-sent: ${notified} attorney(s) — ${county}`,
      lines: [
        ["requestId", id],
        ["county", county],
        ["isRemote", isRemote],
        ["notified", notified],
        ["candidates", attorneySnaps.size],
        ["adminOverride", true],
        ["errors", errors.length ? errors.slice(0, 3).join("; ") : "none"],
      ],
    });

    return NextResponse.json({
      success: true,
      notified,
      candidates: attorneySnaps.size,
      errors: errors.slice(0, 5),
      adminOverride: true,
    });
  } catch (error) {
    console.error("Admin notify error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to send job alerts.",
      },
      { status: 500 }
    );
  }
}
