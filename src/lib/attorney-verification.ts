/**
 * Attorney license verification. Approval requires a platform admin to look
 * the bar number up in the State Bar of Nevada directory, confirm the name and
 * an Active status, and keep a PDF of the record on file. There is no reliable
 * automated State Bar of Nevada lookup, so nothing is auto-approved (see
 * `attorney-signup-review.ts` and SETUP.md).
 */

/** Public State Bar of Nevada member search ("Find a Lawyer"). */
export const NVBAR_FIND_A_LAWYER_URL = "https://nvbar.org/for-the-public/find-a-lawyer/";

export const ATTORNEY_VERIFICATION_STATUSES = [
  "pending",
  "approved",
  "rejected",
] as const;

export type AttorneyVerificationStatus =
  (typeof ATTORNEY_VERIFICATION_STATUSES)[number];

export type AttorneyVerificationFields = {
  verificationStatus?: AttorneyVerificationStatus | string | null;
  /** Legacy boolean — treated as approved only when true AND status missing. */
  verified?: boolean | null;
  barNumber?: string | null;
  barRecordUrl?: string | null;
  barStatusAtCheck?: string | null;
  barRecordPdfPath?: string | null;
  verifiedBy?: string | null;
  verifiedAt?: unknown;
  rejectionReason?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  displayName?: string | null;
};

export function normalizeVerificationStatus(
  data: AttorneyVerificationFields | null | undefined
): AttorneyVerificationStatus {
  const raw = data?.verificationStatus;
  if (raw === "pending" || raw === "approved" || raw === "rejected") {
    return raw;
  }
  // Legacy: only treat explicit verified:true as approved when status is absent.
  if (data?.verified === true) return "approved";
  return "pending";
}

/** True when the attorney may see/accept jobs and complete Connect payouts. */
export function isAttorneyApproved(
  data: AttorneyVerificationFields | null | undefined
): boolean {
  return normalizeVerificationStatus(data) === "approved";
}

export function attorneyCannotAcceptReason(
  data: AttorneyVerificationFields | null | undefined
): string | null {
  const status = normalizeVerificationStatus(data);
  if (status === "approved") return null;
  if (status === "rejected") {
    return "Your account was not approved. Contact support if you believe this is an error.";
  }
  return "Your account is under review. You can accept jobs once your State Bar license is verified.";
}

export function isActiveBarStatus(status: string | null | undefined): boolean {
  return (status ?? "").trim().toLowerCase() === "active";
}

export function canApproveAttorney(input: {
  barRecordPdfPath?: string | null;
  barStatusAtCheck?: string | null;
}): { ok: boolean; reason?: string } {
  if (!input.barRecordPdfPath?.trim()) {
    return {
      ok: false,
      reason: "A PDF of the State Bar of Nevada record must be on file before approval.",
    };
  }
  if (!isActiveBarStatus(input.barStatusAtCheck)) {
    return {
      ok: false,
      reason: 'Bar status at check must be "Active" before approval.',
    };
  }
  return { ok: true };
}

/** Find a Lawyer search pre-filled with the bar number (the page reads ?usearch=). */
export function nvBarLookupUrl(barNumber: string): string {
  const digits = barNumber.replace(/\D/g, "");
  return `${NVBAR_FIND_A_LAWYER_URL}?usearch=${encodeURIComponent(digits)}`;
}

export function barRecordStoragePath(
  uid: string,
  barNumber: string,
  date = new Date()
): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  const digits = barNumber.replace(/\D/g, "");
  return `attorney-verifications/${uid}/nvbar-${digits}-${y}${m}${d}.pdf`;
}
