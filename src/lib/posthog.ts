/**
 * PostHog project key. NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is read for backward
 * compatibility with earlier deploys. Empty when unset so local/dev runs
 * without a key skip initialization instead of throwing.
 */
export const POSTHOG_KEY =
  process.env.NEXT_PUBLIC_POSTHOG_KEY ??
  process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN ??
  "";

/** Managed reverse proxy. Override with NEXT_PUBLIC_POSTHOG_HOST if needed. */
export const POSTHOG_HOST =
  process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com";

export const POSTHOG_UI_HOST =
  process.env.NEXT_PUBLIC_POSTHOG_UI_HOST ?? "https://us.posthog.com";

export function isPosthogConfigured(): boolean {
  return Boolean(POSTHOG_KEY);
}
