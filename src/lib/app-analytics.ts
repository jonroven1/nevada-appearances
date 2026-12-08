/**
 * PostHog context for telling the iOS app (Capacitor shell loading the live
 * site) apart from the website, plus app lifecycle events.
 *
 * Web-only on purpose: the shell picks up a web deploy immediately, while a
 * native plugin only reaches users with a new TestFlight / App Store build.
 * The native app version/build is read from the @capacitor/app plugin only
 * when the installed binary ships it.
 */
import { isNativeCapacitorGlobal } from "@/lib/native-app";

export const SITE_SUPER_PROPERTY = "nevadaappearances.com";
export const NATIVE_APP_INFO_PLUGIN = "App";
/** sessionStorage lives as long as the web view, so this marks one app launch. */
export const APP_OPENED_SESSION_KEY = "ca_app_opened";

export const APP_LIFECYCLE_EVENTS = {
  opened: "app_opened",
  foregrounded: "app_foregrounded",
  backgrounded: "app_backgrounded",
} as const;

export interface CapacitorAnalyticsGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  isPluginAvailable?: (name: string) => boolean;
}

type Transport = "XHR" | "fetch" | "sendBeacon";

export interface AnalyticsClient {
  register(properties: Record<string, unknown>): void;
  capture(
    event: string,
    properties?: Record<string, unknown>,
    options?: { send_instantly?: boolean; transport?: Transport }
  ): unknown;
}

export interface NativeAppInfo {
  version: string;
  build: string;
}

export function isNativeAppAnalytics(cap: CapacitorAnalyticsGlobal | null | undefined): boolean {
  return isNativeCapacitorGlobal(cap);
}

export function getPlatformSuperProperties(
  cap: CapacitorAnalyticsGlobal | null | undefined
): Record<string, string> {
  if (!isNativeCapacitorGlobal(cap)) return { platform: "web" };
  let platform = "ios";
  try {
    const reported = cap?.getPlatform?.();
    if (reported && reported !== "web") platform = reported;
  } catch {
    // keep the default
  }
  return { platform, app: "capacitor" };
}

export function nativeAppInfoProperties(info: NativeAppInfo | null): Record<string, string> {
  if (!info) return {};
  return {
    ...(info.version ? { app_version: info.version } : {}),
    ...(info.build ? { app_build: info.build } : {}),
  };
}

let cachedNativeAppInfo: NativeAppInfo | null = null;

export function setCachedNativeAppInfo(info: NativeAppInfo | null): void {
  cachedNativeAppInfo = info;
}

export function getCachedNativeAppInfo(): NativeAppInfo | null {
  return cachedNativeAppInfo;
}

/**
 * Super properties sent with every event. `posthog.reset()` clears super
 * properties, so this must run again after sign-out.
 */
export function getBaseSuperProperties(
  cap: CapacitorAnalyticsGlobal | null | undefined,
  info: NativeAppInfo | null = cachedNativeAppInfo
): Record<string, string> {
  return {
    site: SITE_SUPER_PROPERTY,
    ...getPlatformSuperProperties(cap),
    ...(isNativeCapacitorGlobal(cap) ? nativeAppInfoProperties(info) : {}),
  };
}

export function registerBaseSuperProperties(
  client: AnalyticsClient,
  cap: CapacitorAnalyticsGlobal | null | undefined,
  info: NativeAppInfo | null = cachedNativeAppInfo
): void {
  client.register(getBaseSuperProperties(cap, info));
}

/** Person properties added on identify inside the app (web adds none). */
export function getAppPersonProperties(
  cap: CapacitorAnalyticsGlobal | null | undefined,
  info: NativeAppInfo | null = cachedNativeAppInfo
): Record<string, unknown> {
  if (!isNativeCapacitorGlobal(cap)) return {};
  const { app_version } = nativeAppInfoProperties(info);
  return {
    used_ios_app: true,
    ...(app_version ? { last_ios_app_version: app_version } : {}),
  };
}

/**
 * Resolves the native version/build when the installed binary includes the
 * @capacitor/app plugin; null on the web, in older builds, or on any error.
 */
export async function loadNativeAppInfo(
  cap: CapacitorAnalyticsGlobal | null | undefined,
  getInfo: () => Promise<{ version?: unknown; build?: unknown }>
): Promise<NativeAppInfo | null> {
  if (!isNativeCapacitorGlobal(cap)) return null;
  try {
    if (!cap?.isPluginAvailable?.(NATIVE_APP_INFO_PLUGIN)) return null;
    const { version, build } = await getInfo();
    const info = {
      version: typeof version === "string" ? version : "",
      build: typeof build === "string" ? build : "",
    };
    return info.version || info.build ? info : null;
  } catch {
    return null;
  }
}

interface LifecycleTarget {
  addEventListener(type: string, listener: () => void): void;
}

interface SessionStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * The Capacitor iOS bridge dispatches `resume` / `pause` on `document` when
 * the app scene enters the foreground / background (no plugin needed).
 * `app_opened` fires once per web view lifetime, not on every full page load.
 */
export function installAppLifecycleTracking(
  client: AnalyticsClient,
  target: LifecycleTarget,
  session: SessionStore | null
): void {
  let firstLaunch = true;
  try {
    if (session?.getItem(APP_OPENED_SESSION_KEY)) firstLaunch = false;
    else session?.setItem(APP_OPENED_SESSION_KEY, "1");
  } catch {
    // storage blocked: treat as a launch
  }
  if (firstLaunch) client.capture(APP_LIFECYCLE_EVENTS.opened);

  target.addEventListener("resume", () => {
    client.capture(APP_LIFECYCLE_EVENTS.foregrounded);
  });
  target.addEventListener("pause", () => {
    // iOS may suspend the web view right after this; a beacon survives that.
    client.capture(APP_LIFECYCLE_EVENTS.backgrounded, undefined, {
      send_instantly: true,
      transport: "sendBeacon",
    });
  });
}
