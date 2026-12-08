/**
 * Helpers for sign-in inside the Capacitor iOS shell.
 *
 * The shell loads the live website, so a web deploy reaches every installed
 * app immediately while native plugins only arrive with a new TestFlight /
 * App Store build. Code that calls a native plugin must therefore check that
 * the running binary actually ships it.
 */

export const NATIVE_AUTH_PLUGIN = "FirebaseAuthentication";

export const NATIVE_GOOGLE_UNAVAILABLE_MESSAGE =
  "Google sign-in needs the latest version of the Nevada Appearances app. " +
  "Please update the app, or sign in with your email and password.";

/** Subset of the Capacitor global used here (keeps this module testable). */
export interface CapacitorLike {
  isNativePlatform(): boolean;
  isPluginAvailable(name: string): boolean;
}

export function isNativeShell(cap: CapacitorLike): boolean {
  try {
    return cap.isNativePlatform();
  } catch {
    return false;
  }
}

export function isNativeAuthPluginAvailable(cap: CapacitorLike): boolean {
  try {
    return cap.isPluginAvailable(NATIVE_AUTH_PLUGIN);
  } catch {
    return false;
  }
}

export type GoogleSignInStrategy = "web" | "native" | "native-unavailable";

/**
 * Web browsers use the Firebase JS popup/redirect flow. The native shell uses
 * the Google Sign-In SDK (WKWebView blocks Google OAuth and passkeys), which
 * is only possible when the installed build registered the plugin.
 */
export function chooseGoogleSignInStrategy(cap: CapacitorLike): GoogleSignInStrategy {
  if (!isNativeShell(cap)) return "web";
  return isNativeAuthPluginAvailable(cap) ? "native" : "native-unavailable";
}

/** Capacitor's "plugin is not implemented on ios" (code UNIMPLEMENTED). */
export function isPluginUnimplementedError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { code, message } = error as { code?: unknown; message?: unknown };
  if (code === "UNIMPLEMENTED" || code === "UNAVAILABLE") return true;
  return typeof message === "string" && /is not implemented on (ios|android)/i.test(message);
}
