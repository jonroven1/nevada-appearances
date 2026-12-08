import posthog from "posthog-js";
import { isPosthogConfigured } from "@/lib/posthog";
import { getStoredReferrer } from "@/lib/referral";
import {
  getAppPersonProperties,
  registerBaseSuperProperties,
  type CapacitorAnalyticsGlobal,
} from "@/lib/app-analytics";

function getCapacitorGlobal(): CapacitorAnalyticsGlobal | undefined {
  return (window as { Capacitor?: CapacitorAnalyticsGlobal }).Capacitor;
}

export type AnalyticsEventName =
  | "sign_up"
  | "onboarding_complete"
  | "payment_method_started"
  | "payment_method_saved"
  | "card_payment"
  | "request_created"
  | "request_accepted"
  | "request_cancelled"
  | "request_expired"
  | "request_viewed"
  | "request_alert_sent"
  | "appearance_report_submitted"
  | "appearance_payout_approved"
  | "appearance_dispute_flagged"
  | "attorney_approved"
  | "payout_setup_completed"
  | "directory_join_click"
  | "directory_coverage_click"
  | "referral_link_shared";

function isInternalAnalyticsEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.toLowerCase().trim();
  const fromEnv = (
    process.env.NEXT_PUBLIC_ADMIN_EMAILS ??
    process.env.NEXT_PUBLIC_INTERNAL_EMAILS ??
    ""
  )
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  const defaults = ["jonroven@gmail.com"];
  return [...fromEnv, ...defaults].includes(normalized);
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

function isPosthogReady(): boolean {
  return isPosthogConfigured();
}

/** Ensure gtag exists even before the external script finishes loading. */
export function ensureGtag(): void {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag === "function") return;
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer!.push(args);
  };
}

export function trackGaPageView(input: {
  pagePath: string;
  pageTitle?: string;
  pageLocation?: string;
}): void {
  if (typeof window === "undefined" || !GA_ID) return;
  ensureGtag();
  window.gtag?.("event", "page_view", {
    send_to: GA_ID,
    page_path: input.pagePath,
    page_title: input.pageTitle ?? document.title,
    page_location: input.pageLocation ?? window.location.href,
  });
}

/**
 * Map product events → GA4 recommended conversion events.
 * PostHog keeps the product event names; GA gets both for debugging + conversions.
 */
function gaConversionEvents(
  name: AnalyticsEventName,
  properties?: Record<string, unknown>
): Array<{ event: string; params: Record<string, unknown> }> {
  const role = typeof properties?.role === "string" ? properties.role : undefined;
  const method =
    typeof properties?.method === "string" ? properties.method : undefined;
  const requestId =
    typeof properties?.request_id === "string"
      ? properties.request_id
      : undefined;

  const shared: Record<string, unknown> = {
    send_to: GA_ID,
    ...(role ? { user_role: role } : {}),
    ...(method ? { method } : {}),
    ...(requestId ? { request_id: requestId } : {}),
  };

  switch (name) {
    case "sign_up":
      return [
        { event: "sign_up", params: { ...shared, method: method ?? "email" } },
        {
          event: "generate_lead",
          params: {
            ...shared,
            currency: "USD",
            value: 0,
            lead_source: method ? `signup_${method}` : "signup",
          },
        },
      ];
    case "onboarding_complete":
      return [
        {
          event: "generate_lead",
          params: {
            ...shared,
            currency: "USD",
            value: 0,
            lead_source: role === "attorney" ? "attorney_onboarding" : "firm_onboarding",
          },
        },
      ];
    case "request_created":
      return [
        {
          event: "generate_lead",
          params: {
            ...shared,
            currency: "USD",
            value:
              typeof properties?.value === "number"
                ? properties.value
                : typeof properties?.total_cents === "number"
                  ? Number(properties.total_cents) / 100
                  : 0,
            lead_source: "appearance_request",
            county: properties?.county,
            appearance_type: properties?.appearance_type,
          },
        },
      ];
    case "payment_method_saved":
      return [
        {
          event: "add_payment_info",
          params: {
            ...shared,
            payment_type: "card",
            source: properties?.source,
          },
        },
      ];
    case "card_payment":
    case "request_accepted": {
      const value =
        typeof properties?.value === "number"
          ? properties.value
          : typeof properties?.total_cents === "number"
            ? Number(properties.total_cents) / 100
            : typeof properties?.amount_cents === "number"
              ? Number(properties.amount_cents) / 100
              : undefined;
      const transactionId =
        (typeof properties?.payment_intent_id === "string"
          ? properties.payment_intent_id
          : undefined) ??
        requestId ??
        `accept_${Date.now()}`;
      const params: Record<string, unknown> = {
        ...shared,
        currency: "USD",
        transaction_id: transactionId,
        payment_status: properties?.payment_status,
      };
      if (typeof value === "number") {
        params.value = value;
        params.items = [
          {
            item_id: "appearance_match",
            item_name: "Matched appearance booking",
            price: value,
            quantity: 1,
          },
        ];
      }
      return [{ event: "purchase", params }];
    }
    default:
      return [{ event: name, params: shared }];
  }
}

export function identifyAnalyticsUser(input: {
  uid: string;
  email?: string | null;
  role?: string | null;
  isAdmin: boolean;
  onboardingComplete?: boolean;
}): void {
  if (typeof window === "undefined" || !isPosthogReady()) return;

  const isInternal = input.isAdmin || isInternalAnalyticsEmail(input.email);

  posthog.identify(input.uid, {
    email: input.email ?? undefined,
    role: input.role ?? undefined,
    is_admin: input.isAdmin,
    is_internal: isInternal,
    // Built-in PostHog flag used by the Internal / Test users cohort.
    $internal_or_test_user: isInternal,
    onboarding_complete: input.onboardingComplete,
    ...getAppPersonProperties(getCapacitorGlobal()),
  });
  posthog.register({
    is_admin: input.isAdmin,
    is_internal: isInternal,
    ...(input.role ? { role: input.role } : {}),
  });
}

/** True when PostHog still holds an identified user from an earlier page load. */
export function isAnalyticsIdentified(): boolean {
  if (typeof window === "undefined" || !isPosthogReady()) return false;
  try {
    return posthog.get_property("$user_state") === "identified";
  } catch {
    return false;
  }
}

export function resetAnalyticsIdentity(): void {
  if (typeof window === "undefined" || !isPosthogReady()) return;
  posthog.unregister("is_admin");
  posthog.unregister("is_internal");
  posthog.unregister("role");
  posthog.reset();
  registerBaseSuperProperties(posthog, getCapacitorGlobal());
}

/**
 * After `posthog.reset()` (logout), re-apply first-touch `referred_by` from the
 * ca_ref cookie so later events keep referral attribution without a reload.
 */
export function reregisterReferralSuperProperty(): void {
  if (typeof window === "undefined" || !isPosthogReady()) return;
  const referredBy = getStoredReferrer();
  if (referredBy) posthog.register({ referred_by: referredBy });
}

export function captureAnalyticsEvent(
  name: AnalyticsEventName,
  properties?: Record<string, unknown>
): void {
  if (typeof window === "undefined") return;

  if (isPosthogReady()) {
    posthog.capture(name, properties);
  }

  if (!GA_ID) return;
  ensureGtag();

  // Always keep the product event name in GA for debugging.
  window.gtag?.("event", name, {
    send_to: GA_ID,
    ...properties,
  });

  for (const { event, params } of gaConversionEvents(name, properties)) {
    if (event === name) continue; // already sent above
    window.gtag?.("event", event, params);
  }
}

/** Exported for unit tests. */
export function __gaConversionEventsForTest(
  name: AnalyticsEventName,
  properties?: Record<string, unknown>
) {
  return gaConversionEvents(name, properties);
}
