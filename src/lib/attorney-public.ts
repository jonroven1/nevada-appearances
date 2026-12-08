import type { PracticeArea } from "@/lib/types";

/**
 * Silent defaults for fields deferred to Profile after the short attorney
 * signup. firestore.rules (isValidAttorneyPublic) requires a non-empty
 * practiceAreas list and a fee between $50 and $5,000, so a doc written
 * without these would be rejected and the attorney would never reach the
 * admin verification queue.
 */
export const DEFAULT_ATTORNEY_APPEARANCE_FEE_CENTS = 17500;
export const DEFAULT_ATTORNEY_PRACTICE_AREA: PracticeArea = "Other";

export const MIN_ATTORNEY_APPEARANCE_FEE_CENTS = 5000;
export const MAX_ATTORNEY_APPEARANCE_FEE_CENTS = 500000;
const MAX_PRACTICE_AREAS = 10;
const MAX_COURTS = 20;

export type NewAttorneyPublicInput = {
  uid: string;
  firstName: string;
  lastName: string;
  barNumber: string;
  counties: string[];
  /** Defaults to `counties` (remote coverage starts matching in-person). */
  remoteCounties?: string[];
  practiceAreas?: string[];
  courts?: string[];
  appearanceFeeCents?: number;
  website?: string;
  bio?: string;
  updatedAt: unknown;
};

export function isValidAppearanceFeeCents(cents: number): boolean {
  return (
    Number.isFinite(cents) &&
    cents >= MIN_ATTORNEY_APPEARANCE_FEE_CENTS &&
    cents <= MAX_ATTORNEY_APPEARANCE_FEE_CENTS
  );
}

/**
 * A brand-new attorneys_public doc that satisfies the client create rule:
 * unverified, pending admin review, zeroed rating counters.
 */
export function buildNewAttorneyPublicProfile(
  input: NewAttorneyPublicInput
): Record<string, unknown> {
  const practiceAreas = (input.practiceAreas ?? [])
    .map((area) => area.trim())
    .filter(Boolean)
    .slice(0, MAX_PRACTICE_AREAS);
  const courts = (input.courts ?? [])
    .map((court) => court.trim())
    .filter(Boolean)
    .slice(0, MAX_COURTS);
  const fee = input.appearanceFeeCents;

  const profile: Record<string, unknown> = {
    uid: input.uid,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    barNumber: input.barNumber,
    counties: input.counties,
    remoteCounties: input.remoteCounties ?? input.counties,
    practiceAreas: practiceAreas.length
      ? practiceAreas
      : [DEFAULT_ATTORNEY_PRACTICE_AREA],
    courts,
    appearanceFee:
      fee !== undefined && isValidAppearanceFeeCents(fee)
        ? fee
        : DEFAULT_ATTORNEY_APPEARANCE_FEE_CENTS,
    rating: 0,
    ratingCount: 0,
    completedAppearances: 0,
    verified: false,
    verificationStatus: "pending",
    updatedAt: input.updatedAt,
  };

  if (input.website) profile.website = input.website;
  if (input.bio?.trim()) profile.bio = input.bio.trim();

  return profile;
}
