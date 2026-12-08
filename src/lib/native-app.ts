/**
 * Marks <html> with `native-app` when the page runs inside the Capacitor iOS
 * shell, so CSS (the `native:` Tailwind variant) can switch to the app layout
 * before first paint. Capacitor injects `window.Capacitor` at document start,
 * so this inline script can run in <head> ahead of the page's own JS.
 */

export const NATIVE_APP_CLASS = "native-app";

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
}

export function isNativeCapacitorGlobal(cap: CapacitorGlobal | null | undefined): boolean {
  if (!cap) return false;
  try {
    if (typeof cap.isNativePlatform === "function") return cap.isNativePlatform();
    if (typeof cap.getPlatform === "function") return cap.getPlatform() !== "web";
  } catch {
    return false;
  }
  return false;
}

/** Adds the class when running natively; returns whether it did. */
export function applyNativeAppClass(
  win: { Capacitor?: CapacitorGlobal } | undefined,
  root: { classList: { add(token: string): void } } | undefined
): boolean {
  if (!win || !root || !isNativeCapacitorGlobal(win.Capacitor)) return false;
  root.classList.add(NATIVE_APP_CLASS);
  return true;
}

/**
 * App-only viewport. WKWebView zooms in when a field under 16px is focused, and
 * lowers its minimum zoom when anything is wider than the screen; either way
 * the page ends up zoomed past its minimum, where it pans sideways (fixed tab
 * bar included) and the native horizontal lock in AppBridgeViewController
 * stands down. Pinning the scale to 1 rules out both. The website keeps
 * pinch-zoom.
 */
export const NATIVE_VIEWPORT_CONTENT =
  "width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, viewport-fit=cover";

interface ViewportMeta {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
}

export function lockNativeViewport(
  doc: { querySelector(selector: string): ViewportMeta | null } | undefined
): void {
  const meta = doc?.querySelector('meta[name="viewport"]');
  if (meta && meta.getAttribute("content") !== NATIVE_VIEWPORT_CONTENT) {
    meta.setAttribute("content", NATIVE_VIEWPORT_CONTENT);
  }
}

export const NATIVE_APP_CLASS_SCRIPT = `(function(){try{var c=window.Capacitor;var n=!!c&&(typeof c.isNativePlatform==="function"?c.isNativePlatform():(typeof c.getPlatform==="function"&&c.getPlatform()!=="web"));if(!n)return;document.documentElement.classList.add(${JSON.stringify(
  NATIVE_APP_CLASS
)});var m=document.querySelector('meta[name="viewport"]');if(m)m.setAttribute("content",${JSON.stringify(
  NATIVE_VIEWPORT_CONTENT
)});}catch(e){}})();`;
