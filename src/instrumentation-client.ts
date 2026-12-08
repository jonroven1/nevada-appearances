import posthog from "posthog-js";
import {
  POSTHOG_HOST,
  POSTHOG_KEY,
  POSTHOG_UI_HOST,
  isPosthogConfigured,
} from "@/lib/posthog";
import {
  NATIVE_APP_INFO_PLUGIN,
  installAppLifecycleTracking,
  isNativeAppAnalytics,
  loadNativeAppInfo,
  registerBaseSuperProperties,
  setCachedNativeAppInfo,
  type CapacitorAnalyticsGlobal,
} from "@/lib/app-analytics";
import { captureReferralFromUrl } from "@/lib/referral";

// Capacitor injects this at document start inside the iOS app.
const capacitor = (window as { Capacitor?: CapacitorAnalyticsGlobal }).Capacitor;

if (isPosthogConfigured()) {
  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    ui_host: POSTHOG_UI_HOST,
    defaults: "2026-05-30",
    person_profiles: "identified_only",
    // Required for PostHog Error Tracking — without this, unhandled
    // client exceptions never become $exception events.
    capture_exceptions: true,
  });
  registerBaseSuperProperties(posthog, capacitor);

  if (isNativeAppAnalytics(capacitor)) {
    void import("@capacitor/core")
      .then(({ registerPlugin }) =>
        loadNativeAppInfo(capacitor, () =>
          registerPlugin<{ getInfo(): Promise<{ version?: unknown; build?: unknown }> }>(
            NATIVE_APP_INFO_PLUGIN
          ).getInfo()
        )
      )
      .catch(() => null)
      .then((info) => {
        if (info) {
          setCachedNativeAppInfo(info);
          registerBaseSuperProperties(posthog, capacitor);
        }
        let session: Storage | null = null;
        try {
          session = window.sessionStorage;
        } catch {
          session = null;
        }
        installAppLifecycleTracking(posthog, document, session);
      });
  }
}

// Referral attribution: keep `?ref=<uid>` for 90 days (first touch wins).
try {
  const referredBy = captureReferralFromUrl(window.location.href);
  if (referredBy && isPosthogConfigured()) {
    posthog.register({ referred_by: referredBy });
  }
} catch (error) {
  console.warn("Referral capture failed:", error);
}
