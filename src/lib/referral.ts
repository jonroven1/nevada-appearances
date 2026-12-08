/**
 * Referral attribution.
 *
 * A user shares `https://nevadaappearances.com/<path>?ref=<their uid>`.
 * When a visitor lands with `?ref=`, we keep the referrer id in a first-party
 * cookie (first touch wins) and register it on PostHog so every event from
 * that visitor carries `referred_by`. At sign-up we credit the referrer via
 * `/api/referrals`.
 *
 * Tracking only — no rewards. Nevada RPC 7.2(b) generally bars giving
 * anything of value for recommending a lawyer's services.
 */

export const REFERRAL_PARAM = "ref";
export const REFERRAL_COOKIE = "ca_ref";
export const REFERRAL_COOKIE_DAYS = 90;

/** Firebase Auth uids are 28 chars today; allow a safe range of [A-Za-z0-9]. */
const REFERRER_ID_RE = /^[A-Za-z0-9]{20,40}$/;

export function isValidReferrerId(value: unknown): value is string {
  return typeof value === "string" && REFERRER_ID_RE.test(value);
}

export function readReferrerFromCookie(cookieHeader: string): string | null {
  for (const part of cookieHeader.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === REFERRAL_COOKIE) {
      const v = decodeURIComponent(rest.join("="));
      return isValidReferrerId(v) ? v : null;
    }
  }
  return null;
}

/** Referrer id stored for this browser, if any. */
export function getStoredReferrer(): string | null {
  if (typeof document === "undefined") return null;
  return readReferrerFromCookie(document.cookie);
}

/**
 * Reads `?ref=` from the given URL. Saves it (first touch wins) and returns
 * the referrer id now in effect for this browser.
 */
export function captureReferralFromUrl(href: string): string | null {
  if (typeof document === "undefined") return null;
  const existing = getStoredReferrer();
  if (existing) return existing;

  let ref: string | null = null;
  try {
    ref = new URL(href).searchParams.get(REFERRAL_PARAM);
  } catch {
    return null;
  }
  if (!isValidReferrerId(ref)) return null;

  const maxAge = REFERRAL_COOKIE_DAYS * 24 * 60 * 60;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${REFERRAL_COOKIE}=${encodeURIComponent(ref)}; Max-Age=${maxAge}; Path=/; SameSite=Lax${secure}`;
  return ref;
}

/** Share link for `path` credited to `uid`. */
export function buildReferralUrl(
  uid: string,
  path = "/",
  origin = "https://nevadaappearances.com"
): string {
  const url = new URL(path, origin);
  url.searchParams.delete(REFERRAL_PARAM);
  url.searchParams.set(REFERRAL_PARAM, uid);
  return url.toString();
}
