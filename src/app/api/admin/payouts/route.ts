import { NextRequest, NextResponse } from "next/server";
import type { DocumentData } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { requirePlatformAdmin } from "@/lib/admin";
import { toMillis } from "@/lib/payout-gating";

function iso(raw: unknown): string | null {
  const ms = toMillis(raw);
  return ms == null ? null : new Date(ms).toISOString();
}

function serialize(id: string, d: DocumentData) {
  const report = d.appearanceReport;
  const dispute = d.dispute;
  return {
    id,
    status: d.status,
    payoutStatus: d.payoutStatus ?? null,
    firmId: d.firmId,
    firmName: d.firmName ?? "",
    attorneyId: d.attorneyId ?? null,
    attorneyName: d.attorneyName ?? "",
    caseNumber: d.caseNumber ?? "",
    caseName: d.caseName ?? "",
    county: d.county ?? "",
    court: d.court ?? "",
    hearingType: d.hearingType ?? "",
    hearingDate: iso(d.hearingDate),
    budgetCents: d.budgetCents ?? 0,
    totalCents: d.totalCents ?? 0,
    payoutEligibleAt: iso(d.payoutEligibleAt),
    stripeTransferId: d.stripeTransferId ?? null,
    report: report
      ? {
          appeared: report.appeared === true,
          outcome: report.outcome ?? "",
          nextHearingDate: report.nextHearingDate ?? null,
          notes: report.notes ?? "",
          attachments: Array.isArray(report.attachments) ? report.attachments : [],
          submittedAt: iso(report.submittedAt),
        }
      : null,
    adminReview: d.adminReview
      ? {
          reason: d.adminReview.reason ?? "",
          escalatedAt: iso(d.adminReview.escalatedAt),
        }
      : null,
    reportReminder24hSentAt: iso(d.reportReminder24hSentAt),
    reportReminder72hSentAt: iso(d.reportReminder72hSentAt),
    dispute: dispute
      ? {
          type: dispute.type,
          reason: dispute.reason ?? "",
          flaggedByRole: dispute.flaggedByRole ?? "",
          flaggedAt: iso(dispute.flaggedAt),
          resolution: dispute.resolution ?? null,
        }
      : null,
  };
}

/** Admin-only: appearances whose attorney payout is held, in review, or disputed. */
export async function GET(request: NextRequest) {
  const db = getAdminDb();
  try {
    const auth = await requirePlatformAdmin(request.headers.get("Authorization"), db);
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const [reviewSnap, heldSnap] = await Promise.all([
      db
        .collection("appearance_requests")
        .where("payoutStatus", "in", ["disputed", "admin_review", "report_submitted", "approved"])
        .limit(200)
        .get(),
      db
        .collection("appearance_requests")
        .where("payoutStatus", "==", "held")
        .limit(200)
        .get(),
    ]);

    const now = Date.now();
    const rows = [
      ...reviewSnap.docs.map((doc) => serialize(doc.id, doc.data())),
      // Only surface held payouts once the appearance time has passed.
      ...heldSnap.docs
        .filter((doc) => (toMillis(doc.data().hearingDate) ?? Infinity) <= now)
        .map((doc) => serialize(doc.id, doc.data())),
    ];

    const order = ["disputed", "admin_review", "approved", "report_submitted", "held"];
    rows.sort(
      (a, b) =>
        order.indexOf(a.payoutStatus ?? "") - order.indexOf(b.payoutStatus ?? "") ||
        (a.hearingDate ?? "").localeCompare(b.hearingDate ?? "")
    );

    return NextResponse.json({ rows });
  } catch (error) {
    console.error("Admin payouts list error:", error);
    return NextResponse.json({ error: "Failed to load payouts." }, { status: 500 });
  }
}
