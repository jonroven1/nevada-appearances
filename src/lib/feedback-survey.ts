export const FEEDBACK_ROLES = [
  { value: "hiring_firm", label: "Hiring firm / attorney" },
  { value: "appearance_attorney", label: "Appearance attorney" },
  { value: "other", label: "Other / not sure" },
] as const;

export type FeedbackRole = (typeof FEEDBACK_ROLES)[number]["value"];

export const FEEDBACK_RECOMMEND = [
  { value: "yes", label: "Yes" },
  { value: "maybe", label: "Maybe" },
  { value: "no", label: "No" },
] as const;

export type FeedbackRecommend = (typeof FEEDBACK_RECOMMEND)[number]["value"];

export const FEEDBACK_RATING_MIN = 1;
export const FEEDBACK_RATING_MAX = 5;
export const FEEDBACK_COMMENT_MAX = 3000;

export function isFeedbackRole(value: string): value is FeedbackRole {
  return FEEDBACK_ROLES.some((role) => role.value === value);
}

export function isFeedbackRecommend(
  value: string
): value is FeedbackRecommend {
  return FEEDBACK_RECOMMEND.some((option) => option.value === value);
}

export function isFeedbackRating(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= FEEDBACK_RATING_MIN &&
    value <= FEEDBACK_RATING_MAX
  );
}

export function feedbackRoleLabel(value: FeedbackRole): string {
  return (
    FEEDBACK_ROLES.find((role) => role.value === value)?.label ?? value
  );
}

export function feedbackRecommendLabel(value: FeedbackRecommend): string {
  return (
    FEEDBACK_RECOMMEND.find((option) => option.value === value)?.label ??
    value
  );
}
