import type { AppearanceRequest, AttorneyPublicProfile } from "@/lib/types";

/** County + remote match for attorney ↔ open request. */
export function attorneyMatchesRequest(
  attorney: Pick<AttorneyPublicProfile, "counties" | "remoteCounties">,
  request: Pick<AppearanceRequest, "county" | "isRemote">
): boolean {
  const county = request.county?.trim();
  if (!county) return false;

  if (request.isRemote) {
    return (attorney.remoteCounties ?? []).includes(county);
  }

  return (attorney.counties ?? []).includes(county);
}

export function normalizeBarNumber(raw: string): string {
  return raw.replace(/\D/g, "");
}

/** State Bar of Nevada member numbers are numeric (currently up to 5 digits). */
export function isValidNevadaBarNumber(raw: string): boolean {
  const digits = normalizeBarNumber(raw);
  return /^\d{1,6}$/.test(digits);
}
