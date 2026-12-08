import type { Firestore } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";
import { normalizeVerificationStatus } from "@/lib/attorney-verification";
import { writeVerificationAudit } from "@/lib/audit";
import {
  buildAttorneyVerificationEmail,
  deliverAccountEmail,
} from "@/lib/account-notices";
import { sendApprovalOpenJobsEmail } from "@/lib/email";
import { findOpenJobsForAttorneyCounties } from "@/lib/notify-open-jobs";
import { isSmsConfigured, sendApprovalOpenJobsSms } from "@/lib/sms";
import { captureServerAnalyticsEvent } from "@/lib/posthog-server";

export type ApproveAttorneyInput = {
  uid: string;
  /** Platform admin uid. */
  actorUid: string;
  barStatusAtCheck: string;
  /** Admin confirmed name, Active status and discipline on the State Bar of Nevada listing. */
  barRecordConfirmed: boolean;
  auditDetails?: Record<string, unknown>;
};

export type ApproveAttorneyResult = {
  previousStatus: ReturnType<typeof normalizeVerificationStatus>;
  openJobCount: number;
  emailSent: boolean;
  smsSent: boolean;
};

/**
 * Mark an attorney approved, audit it, and send the approval email plus the
 * open-jobs email/SMS. Callers must check `canApproveAttorney` and the
 * admin's State Bar confirmation first. The status flip runs in a transaction
 * so concurrent approvals notify the attorney once.
 */
export async function approveAttorney(
  db: Firestore,
  input: ApproveAttorneyInput
): Promise<ApproveAttorneyResult> {
  const { uid, actorUid, barStatusAtCheck } = input;
  const attorneyRef = db.collection("attorneys_public").doc(uid);

  const { previousStatus, data } = await db.runTransaction(async (tx) => {
    const snap = await tx.get(attorneyRef);
    if (!snap.exists) throw new Error("Attorney not found.");
    const current = snap.data()!;
    tx.update(attorneyRef, {
      verificationStatus: "approved",
      verified: true,
      barStatusAtCheck,
      barStatus: barStatusAtCheck,
      rejectionReason: FieldValue.delete(),
      verifiedBy: actorUid,
      verifiedAt: FieldValue.serverTimestamp(),
      barVerifiedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { previousStatus: normalizeVerificationStatus(current), data: current };
  });

  await writeVerificationAudit(db, {
    attorneyUid: uid,
    adminUid: actorUid,
    action: "approve",
    details: {
      ...input.auditDetails,
      barStatusAtCheck,
      barRecordPdfPath: data.barRecordPdfPath ?? null,
      barRecordConfirmed: input.barRecordConfirmed,
    },
  });

  const result: ApproveAttorneyResult = {
    previousStatus,
    openJobCount: 0,
    emailSent: false,
    smsSent: false,
  };

  const userSnap = await db.collection("users").doc(uid).get();
  const user = userSnap.data();
  const firstName = String(data.firstName ?? user?.firstName ?? "");

  if (user?.email && previousStatus !== "approved") {
    await deliverAccountEmail(
      String(user.email),
      buildAttorneyVerificationEmail({
        firstName,
        decision: "approved",
        occurredAt: new Date(),
      }),
      `attorney_approved uid=${uid}`
    );

    const counties = Array.isArray(data.counties) ? (data.counties as string[]) : [];
    const remoteCounties = Array.isArray(data.remoteCounties)
      ? (data.remoteCounties as string[])
      : [];
    const openJobs = await findOpenJobsForAttorneyCounties(db, counties, remoteCounties);
    result.openJobCount = openJobs.length;

    if (openJobs.length > 0) {
      if (user.emailAlertsEnabled !== false) {
        const alertResult = await sendApprovalOpenJobsEmail({
          to: String(user.email),
          firstName,
          jobs: openJobs,
        });
        result.emailSent = Boolean(alertResult.sent);
      }
      if (user.smsAlertsEnabled === true && user.phone && isSmsConfigured()) {
        const sms = await sendApprovalOpenJobsSms({
          to: String(user.phone),
          jobCount: openJobs.length,
          firstRequestId: openJobs[0].requestId,
        });
        result.smsSent = Boolean(sms.sent);
      }
      if (result.emailSent || result.smsSent) {
        await captureServerAnalyticsEvent({
          distinctId: uid,
          event: "request_alert_sent",
          insertId: `request_alert_sent:approval:${uid}:${openJobs[0].requestId}`,
          properties: {
            role: "attorney",
            source: "attorney_approved",
            notified: 1,
            job_count: openJobs.length,
            request_ids: openJobs.map((j) => j.requestId),
            email_sent: result.emailSent,
            sms_sent: result.smsSent,
          },
        });
      }
    }
  }

  await captureServerAnalyticsEvent({
    distinctId: uid,
    event: "attorney_approved",
    insertId: `attorney_approved:${uid}`,
    properties: {
      role: "attorney",
      admin_uid: actorUid,
      bar_status: barStatusAtCheck,
    },
  });

  return result;
}
