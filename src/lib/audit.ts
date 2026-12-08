import type { Firestore } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";

export type VerificationAuditAction =
  | "bar_record_pdf_upload"
  | "signup_review_flagged"
  | "approve"
  | "reject";

/** Append-only audit log for attorney verification actions. */
export async function writeVerificationAudit(
  db: Firestore,
  entry: {
    attorneyUid: string;
    /** Admin uid, or `signup-review` for entries written by the signup flow. */
    adminUid: string;
    action: VerificationAuditAction;
    automatic?: boolean;
    details?: Record<string, unknown>;
  }
): Promise<void> {
  await db.collection("verification_audit").add({
    attorneyUid: entry.attorneyUid,
    adminUid: entry.adminUid,
    action: entry.action,
    automatic: entry.automatic === true,
    details: entry.details ?? {},
    createdAt: FieldValue.serverTimestamp(),
  });
}
