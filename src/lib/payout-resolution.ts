import { FieldValue } from "firebase-admin/firestore";

export type AdminResolution = "released" | "refunded" | "dismissed";

/**
 * Audit fields recording an admin decision on a frozen payout: the firm's
 * flag (`dispute`) or the overdue-report escalation (`adminReview`).
 */
export function adminResolutionFields(
  appearance: Record<string, unknown>,
  resolution: AdminResolution,
  adminUid: string,
  note?: string
): Record<string, unknown> {
  const prefix =
    appearance.payoutStatus === "disputed"
      ? "dispute"
      : appearance.payoutStatus === "admin_review"
        ? "adminReview"
        : null;
  if (!prefix) {
    return note ? { adminResolutionNote: note } : {};
  }
  return {
    [`${prefix}.resolvedAt`]: FieldValue.serverTimestamp(),
    [`${prefix}.resolution`]: resolution,
    [`${prefix}.resolvedBy`]: adminUid,
    ...(note ? { [`${prefix}.resolutionNote`]: note } : {}),
  };
}
