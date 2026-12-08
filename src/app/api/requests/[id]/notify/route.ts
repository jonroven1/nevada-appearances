import { NextRequest, NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import { isPlatformAdminToken } from "@/lib/admin";
import {
  isEmailConfigured,
  sendJobAlertEmail,
  sendOpsEventEmail,
} from "@/lib/email";
import { isSmsConfigured, sendJobAlertSms } from "@/lib/sms";
import { isAttorneyApproved } from "@/lib/attorney-verification";
import { captureServerAnalyticsEvent } from "@/lib/posthog-server";

const MAX_ALERTS = 50;

/**
 * Notify attorneys whose coverage counties match this open request.
 * Firm that owns the request (or admin) may call after creating it.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const decoded = await verifyIdToken(authHeader.slice(7));
    const db = getAdminDb();
    const requestRef = db.collection("appearance_requests").doc(id);
    const requestSnap = await requestRef.get();

    if (!requestSnap.exists) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }

    const appearance = requestSnap.data()!;
    const isAdmin = await isPlatformAdminToken(decoded, db);

    if (appearance.firmId !== decoded.uid && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Server-side post event (client also fires request_created; $insert_id dedupes).
    const totalCents =
      typeof appearance.totalCents === "number" ? appearance.totalCents : undefined;
    await captureServerAnalyticsEvent({
      distinctId: appearance.firmId as string,
      event: "request_created",
      insertId: `request_created:${id}`,
      properties: {
        request_id: id,
        county: appearance.county,
        appearance_type: appearance.appearanceType,
        is_remote: Boolean(appearance.isRemote),
        pricing_tier: appearance.pricingTier,
        ...(typeof totalCents === "number"
          ? { total_cents: totalCents, value: totalCents / 100 }
          : {}),
        source: "notify_api",
      },
    });

    if (appearance.status !== "open") {
      return NextResponse.json(
        { error: "Only open requests can trigger alerts." },
        { status: 400 }
      );
    }

    if (appearance.alertsSentAt) {
      return NextResponse.json({
        success: true,
        alreadySent: true,
        notified: appearance.alertsNotifiedCount ?? 0,
      });
    }

    if (!isEmailConfigured() && !isSmsConfigured()) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason:
          "Alerts not configured (set Resend and/or Twilio env vars).",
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
      if (attorneyDoc.id === appearance.firmId) continue;
      // Pending/rejected attorneys are not matched or alerted.
      if (!isAttorneyApproved(attorney)) continue;

      const userSnap = await db.collection("users").doc(attorneyDoc.id).get();
      if (!userSnap.exists) continue;
      const user = userSnap.data()!;
      if (user.role !== "attorney") continue;

      const email =
        user.emailAlertsEnabled === false
          ? null
          : (user.email as string | undefined)?.trim() || null;
      const phone =
        user.smsAlertsEnabled === true
          ? (user.phone as string | undefined)?.trim() || null
          : null;

      if (!email && !phone) continue;

      let sentAny = false;
      if (email && isEmailConfigured()) {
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
        if (result.sent) sentAny = true;
        else if (result.error) errors.push(`${email}: ${result.error}`);
      }

      if (phone && isSmsConfigured()) {
        const sms = await sendJobAlertSms({
          to: phone,
          county,
          hearingType: (appearance.hearingType as string) || "Appearance",
          hearingDate,
          budgetCents: (appearance.budgetCents as number) || 0,
          requestId: id,
        });
        if (sms.sent) sentAny = true;
        else if (sms.error)
          errors.push(`sms …${phone.slice(-4)}: ${sms.error}`);
      }

      if (sentAny) {
        notified += 1;
      }
    }

    await requestRef.update({
      alertsSentAt: FieldValue.serverTimestamp(),
      alertsNotifiedCount: notified,
      updatedAt: FieldValue.serverTimestamp(),
    });

    await captureServerAnalyticsEvent({
      distinctId: appearance.firmId as string,
      event: "request_alert_sent",
      insertId: `request_alert_sent:${id}`,
      properties: {
        request_id: id,
        role: "firm",
        county,
        notified,
        candidates: attorneySnaps.size,
        is_remote: isRemote,
        source: "notify_api",
      },
    });

    void sendOpsEventEmail({
      type: "notification_sent",
      subject: `Job alerts sent: ${notified} attorney(s) — ${county}`,
      lines: [
        ["requestId", id],
        ["county", county],
        ["isRemote", isRemote],
        ["notified", notified],
        ["candidates", attorneySnaps.size],
        ["errors", errors.length ? errors.slice(0, 3).join("; ") : "none"],
      ],
    });

    return NextResponse.json({
      success: true,
      notified,
      candidates: attorneySnaps.size,
      errors: errors.slice(0, 5),
    });
  } catch (error) {
    console.error("Notify attorneys error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to send job alerts.",
      },
      { status: 500 }
    );
  }
}
