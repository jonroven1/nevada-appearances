import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { requirePlatformAdmin } from "@/lib/admin";
import {
  canApproveAttorney,
  normalizeVerificationStatus,
} from "@/lib/attorney-verification";
import { writeVerificationAudit } from "@/lib/audit";
import {
  buildAttorneyVerificationEmail,
  deliverAccountEmail,
} from "@/lib/account-notices";
import { approveAttorney } from "@/lib/attorney-approval";

/**
 * Approve or reject an attorney after admin review.
 * Approval requires a State Bar of Nevada PDF on file, Active bar status, and
 * the admin's confirmation that the listing matches the attorney.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ uid: string }> }
) {
  const { uid } = await params;
  const db = getAdminDb();

  try {
    const auth = await requirePlatformAdmin(
      request.headers.get("Authorization"),
      db
    );
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = (await request.json()) as {
      action?: "approve" | "reject";
      /** @deprecated use action */
      verified?: boolean;
      rejectionReason?: string;
      /** Admin checked name, Active status and discipline on the State Bar of Nevada listing. */
      confirmedBarRecord?: boolean;
      barStatusAtCheck?: string;
    };

    const action: "approve" | "reject" =
      body.action === "approve" || body.action === "reject"
        ? body.action
        : body.verified === false
          ? "reject"
          : "approve";

    const attorneyRef = db.collection("attorneys_public").doc(uid);
    const snap = await attorneyRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Attorney not found." }, { status: 404 });
    }

    const data = snap.data()!;
    const previousStatus = normalizeVerificationStatus(data);
    const userSnap = await db.collection("users").doc(uid).get();
    const user = userSnap.data();

    if (action === "reject") {
      const reason = (body.rejectionReason ?? "").trim();
      if (!reason) {
        return NextResponse.json(
          { error: "rejectionReason is required." },
          { status: 400 }
        );
      }

      await attorneyRef.update({
        verificationStatus: "rejected",
        verified: false,
        rejectionReason: reason,
        verifiedBy: auth.decoded.uid,
        verifiedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      await writeVerificationAudit(db, {
        attorneyUid: uid,
        adminUid: auth.decoded.uid,
        action: "reject",
        details: { rejectionReason: reason },
      });

      const alreadyNotified =
        previousStatus === "rejected" &&
        String(data.rejectionReason ?? "").trim() === reason;
      if (user?.email && !alreadyNotified) {
        await deliverAccountEmail(
          String(user.email),
          buildAttorneyVerificationEmail({
            firstName: String(data.firstName ?? user.firstName ?? ""),
            decision: "rejected",
            rejectionReason: reason,
            occurredAt: new Date(),
          }),
          `attorney_rejected uid=${uid}`
        );
      }

      return NextResponse.json({
        success: true,
        uid,
        verificationStatus: "rejected",
      });
    }

    // Approve
    const barStatusAtCheck =
      (typeof body.barStatusAtCheck === "string" && body.barStatusAtCheck.trim()
        ? body.barStatusAtCheck.trim()
        : null) ||
      (data.barStatusAtCheck as string | undefined) ||
      (data.barStatus as string | undefined) ||
      null;

    const gate = canApproveAttorney({
      barRecordPdfPath: data.barRecordPdfPath as string | undefined,
      barStatusAtCheck,
    });
    if (!gate.ok) {
      return NextResponse.json({ error: gate.reason }, { status: 400 });
    }

    if (body.confirmedBarRecord !== true) {
      return NextResponse.json(
        {
          error:
            "Confirm the State Bar of Nevada listing (name, Active status, discipline) before approving. Set confirmedBarRecord: true.",
        },
        { status: 400 }
      );
    }

    await approveAttorney(db, {
      uid,
      actorUid: auth.decoded.uid,
      barStatusAtCheck: barStatusAtCheck as string,
      barRecordConfirmed: true,
    });

    return NextResponse.json({
      success: true,
      uid,
      verificationStatus: "approved",
      barStatusAtCheck,
    });
  } catch (error) {
    console.error("Admin verify attorney error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to update attorney.",
      },
      { status: 500 }
    );
  }
}
