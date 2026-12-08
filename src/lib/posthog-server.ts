import "server-only";
import { PostHog } from "posthog-node";
import { POSTHOG_HOST, POSTHOG_KEY, isPosthogConfigured } from "@/lib/posthog";

let posthogServer: PostHog | null = null;

/**
 * Lazy posthog-node client for server-side exception capture and events.
 * Exception autocapture is Node-only — Edge cannot register process listeners.
 */
export function getPostHogServer(): PostHog | null {
  if (!isPosthogConfigured()) return null;
  posthogServer ??= new PostHog(POSTHOG_KEY, {
    host: POSTHOG_HOST,
    flushAt: 1,
    flushInterval: 0,
    enableExceptionAutocapture: process.env.NEXT_RUNTIME === "nodejs",
  });
  return posthogServer;
}

/** Report a handled server error to PostHog error tracking. Never throws. */
export async function captureServerException(
  error: unknown,
  input: { distinctId?: string; properties?: Record<string, unknown> } = {}
): Promise<void> {
  try {
    const posthog = getPostHogServer();
    if (!posthog) return;
    posthog.captureException(
      error instanceof Error ? error : new Error(String(error)),
      input.distinctId,
      { ...input.properties, site: "nevadaappearances.com" }
    );
    await posthog.flush();
  } catch (err) {
    console.error("PostHog exception capture failed:", err);
  }
}

/**
 * Capture a product event from a route/webhook. Flushes immediately so
 * short-lived serverless handlers do not drop the event on exit.
 */
export async function captureServerAnalyticsEvent(input: {
  distinctId: string;
  event: string;
  properties?: Record<string, unknown>;
  /** Stable id so accept-route + Stripe webhook do not double-count. */
  insertId?: string;
}): Promise<void> {
  const posthog = getPostHogServer();
  if (!posthog) return;

  posthog.capture({
    distinctId: input.distinctId,
    event: input.event,
    properties: {
      ...input.properties,
      site: "nevadaappearances.com",
      $lib: "posthog-node",
      ...(input.insertId ? { $insert_id: input.insertId } : {}),
    },
  });

  try {
    await posthog.flush();
  } catch (error) {
    console.error("PostHog server flush failed:", error);
  }
}
