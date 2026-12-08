import { createOnRequestError } from "@posthog/next";
import { POSTHOG_HOST, POSTHOG_KEY, isPosthogConfigured } from "@/lib/posthog";

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !isPosthogConfigured()) return;
  const { getPostHogServer } = await import("@/lib/posthog-server");
  getPostHogServer();
}

export const onRequestError = createOnRequestError({
  apiKey: POSTHOG_KEY || undefined,
  host: POSTHOG_HOST,
  disabled: !isPosthogConfigured(),
});
