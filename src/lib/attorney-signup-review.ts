import type { Firestore } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { normalizeVerificationStatus } from "@/lib/attorney-verification";
import { writeVerificationAudit } from "@/lib/audit";
import { sendAdminAttorneyAlert } from "@/lib/admin-alerts";
import { isValidNevadaBarNumber, normalizeBarNumber } from "@/lib/matching";
import { formatFullName } from "@/lib/utils";

/** Admin SDK only (firestore.rules denies clients). Keyed by attorney uid. */
export const SIGNUP_REVIEW_COLLECTION = "attorney_signup_review";

/** `adminUid` on audit entries written by the signup flow (not a person). */
export const SIGNUP_REVIEW_ACTOR = "signup-review";

export type SignupReviewReasonCode = "manual_review" | "invalid_bar_number";

export type SignupReviewState = {
  status?: "needs_review";
  reasonCode?: SignupReviewReasonCode;
  reason?: string;
  barNumber?: string;
  signupAlertSentAt?: unknown;
};

export type SignupReviewResult =
  | { flagged: false; skipped: string }
  | { flagged: true; reasonCode: SignupReviewReasonCode; reason: string; alertSent: boolean };

export function signupReviewReason(rawBarNumber: string): {
  reasonCode: SignupReviewReasonCode;
  reason: string;
} {
  const barNumber = normalizeBarNumber(rawBarNumber);
  if (!isValidNevadaBarNumber(barNumber)) {
    return {
      reasonCode: "invalid_bar_number",
      reason: `Bar number "${rawBarNumber}" is not a valid State Bar of Nevada number — contact the attorney.`,
    };
  }
  return {
    reasonCode: "manual_review",
    reason: `Look up Bar #${barNumber} in the State Bar of Nevada directory and confirm name, Active status, and discipline.`,
  };
}

/**
 * Queue a newly onboarded attorney for manual State Bar of Nevada review and
 * text the owner once per signup. Never approves anyone. Re-flags (and
 * re-alerts) only when the bar number changes.
 */
export async function flagAttorneyForManualReview(
  db: Firestore,
  uid: string,
  options: { now?: number } = {}
): Promise<SignupReviewResult> {
  const now = options.now ?? Date.now();
  const attorneyRef = db.collection("attorneys_public").doc(uid);
  const stateRef = db.collection(SIGNUP_REVIEW_COLLECTION).doc(uid);

  const claim = await db.runTransaction(async (tx) => {
    const [attorneySnap, stateSnap] = [await tx.get(attorneyRef), await tx.get(stateRef)];
    if (!attorneySnap.exists) return { skipped: "no_public_profile" } as const;
    const attorney = attorneySnap.data()!;
    if (normalizeVerificationStatus(attorney) !== "pending") {
      return { skipped: "not_pending" } as const;
    }
    const state = (stateSnap.exists ? stateSnap.data() : undefined) as
      | SignupReviewState
      | undefined;
    const rawBarNumber = String(attorney.barNumber ?? "");
    const barNumber = normalizeBarNumber(rawBarNumber);
    if (state?.status === "needs_review" && state.barNumber === barNumber) {
      return { skipped: "already_flagged" } as const;
    }
    const { reasonCode, reason } = signupReviewReason(rawBarNumber);
    tx.set(
      stateRef,
      {
        status: "needs_review",
        reasonCode,
        reason,
        barNumber,
        flaggedAt: Timestamp.fromMillis(now),
        signupAlertSentAt: FieldValue.delete(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    return { attorney, barNumber, reasonCode, reason } as const;
  });

  if ("skipped" in claim) return { flagged: false, skipped: claim.skipped as string };
  const { attorney, barNumber, reasonCode, reason } = claim;

  await writeVerificationAudit(db, {
    attorneyUid: uid,
    adminUid: SIGNUP_REVIEW_ACTOR,
    action: "signup_review_flagged",
    automatic: true,
    details: { reasonCode, reason, barNumber },
  });

  const alert = await sendAdminAttorneyAlert({
    name: formatFullName(
      attorney.firstName as string | undefined,
      attorney.lastName as string | undefined
    ),
    barNumber: barNumber || String(attorney.barNumber ?? ""),
    counties: Array.isArray(attorney.counties) ? (attorney.counties as string[]) : [],
    reason,
  });
  if (alert.sent) {
    await stateRef.set(
      { signupAlertSentAt: FieldValue.serverTimestamp() },
      { merge: true }
    );
  }

  return { flagged: true, reasonCode, reason, alertSent: alert.sent };
}
