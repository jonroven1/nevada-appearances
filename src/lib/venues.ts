import { bankruptcyCourthousesForCounty } from "@/lib/bankruptcy-courthouses";
import { courthousesForCounty } from "@/lib/courthouses";
import { federalCourthousesForCounty } from "@/lib/federal-courthouses";
import { formatCountyName, WORKERS_COMP_HEARING_TYPES } from "@/lib/constants";
import { wcHearingOfficesForCounty } from "@/lib/wc-hearing-offices";

export type VenueMode = "state" | "workers_comp" | "federal" | "bankruptcy";

export interface VenueOption {
  name: string;
  address: string;
  note?: string;
}

export interface VenueGroup {
  label: string;
  options: VenueOption[];
}

/** Select value for a court that is not in any list. */
export const OTHER_VENUE_VALUE = "__other__";
export const OTHER_VENUE_LABEL = "Other / not listed";

/** Firestore rules cap `court` at 150 chars and `address` at 200. */
export const MAX_COURT_NAME_LENGTH = 150;
export const MAX_ADDRESS_LENGTH = 200;

export function getVenueMode(caseType: string, hearingType: string): VenueMode {
  if (
    caseType === "Workers' Compensation" ||
    WORKERS_COMP_HEARING_TYPES.includes(hearingType)
  ) {
    return "workers_comp";
  }
  if (caseType === "Bankruptcy") return "bankruptcy";
  if (caseType === "Federal") return "federal";
  return "state";
}

export function venueGroupsFor(mode: VenueMode, county: string): VenueGroup[] {
  const pick = (list: VenueOption[]): VenueOption[] =>
    list.map(({ name, address, note }) => ({ name, address, ...(note ? { note } : {}) }));

  const bankruptcy: VenueGroup = {
    label: "U.S. Bankruptcy Courts",
    options: pick(bankruptcyCourthousesForCounty(county)),
  };
  const district: VenueGroup = {
    label: "U.S. District Courts",
    options: pick(federalCourthousesForCounty(county)),
  };

  switch (mode) {
    case "workers_comp":
      return [
        {
          label: "Workers' comp Hearings Division",
          options: pick(wcHearingOfficesForCounty(county)),
        },
      ];
    case "bankruptcy":
      return [bankruptcy, district];
    case "federal":
      return [district, bankruptcy];
    default:
      return [
        { label: `${formatCountyName(county)} courts`, options: pick(courthousesForCounty(county)) },
      ];
  }
}

export function findVenue(groups: VenueGroup[], name: string): VenueOption | undefined {
  for (const group of groups) {
    const match = group.options.find((v) => v.name === name);
    if (match) return match;
  }
  return undefined;
}

/**
 * Court and address to post for the current selection. A listed venue that is
 * no longer offered (county / case type changed) resolves to empty.
 */
export function resolveVenue(
  groups: VenueGroup[],
  selection: string,
  custom: { court: string; address: string }
): { court: string; address: string; isOther: boolean; venue?: VenueOption } {
  if (selection === OTHER_VENUE_VALUE) {
    return { court: custom.court.trim(), address: custom.address.trim(), isOther: true };
  }
  const venue = findVenue(groups, selection);
  return venue
    ? { court: venue.name, address: venue.address, isOther: false, venue }
    : { court: "", address: "", isOther: false };
}
