import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function formatFullName(
  firstName?: string | null,
  lastName?: string | null
): string {
  return [firstName, lastName].filter(Boolean).join(" ").trim();
}

export function splitDisplayName(displayName?: string | null): {
  firstName: string;
  lastName: string;
} {
  if (!displayName?.trim()) {
    return { firstName: "", lastName: "" };
  }

  const parts = displayName.trim().split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: "" };
  }

  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
  };
}

export function getProfileFullName(profile: {
  firstName?: string;
  lastName?: string;
  displayName?: string;
}): string {
  if (profile.firstName) {
    return formatFullName(profile.firstName, profile.lastName);
  }
  return profile.displayName ?? "";
}

export function normalizeWebsiteUrl(url?: string | null): string {
  const trimmed = url?.trim() ?? "";
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `http://${trimmed}`;
}

/** Digits only from a phone input. Strips a leading US country code 1. */
export function phoneDigitsOnly(raw: string | null | undefined): string {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) return digits.slice(1);
  return digits;
}

/** Canonical stored form: exactly 10 US digits, or "" if empty/invalid. */
export function normalizeUsPhoneDigits(
  raw: string | null | undefined
): string | null {
  const digits = phoneDigitsOnly(raw);
  if (!digits) return "";
  if (digits.length !== 10) return null;
  return digits;
}

/** Email/UI display: (123) 456-7890. Falls back to original if not 10 digits. */
export function formatUsPhoneDisplay(
  raw: string | null | undefined
): string {
  const digits = phoneDigitsOnly(raw);
  if (digits.length !== 10) return (raw ?? "").trim();
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

const PACIFIC_TZ = "America/Los_Angeles";

/** "Wed, Dec 9, 2026, 8:30 AM PT" — always Pacific, regardless of server/browser TZ. */
export function formatDate(date: Date): string {
  const formatted = new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC_TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  // ICU emits U+202F before AM/PM, which forces UCS-2 encoding in SMS.
  return `${formatted.replace(/[\u202f\u00a0]/g, " ")} PT`;
}

/** Pacific UTC offset (ms, negative) in effect at `utcMs`. */
function pacificOffsetMs(utcMs: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC_TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const wallAsUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second")
  );
  return wallAsUtc - Math.floor(utcMs / 1000) * 1000;
}

/**
 * A `<input type="datetime-local">` value ("2026-12-09T08:30") read as
 * Pacific wall-clock time (Nevada courts), whatever the browser/server timezone is.
 */
export function parsePacificDateTimeLocal(value: string): Date | null {
  const m = value
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const wallAsUtc = Date.UTC(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    Number(m[6] ?? 0)
  );
  if (Number.isNaN(wallAsUtc)) return null;
  // Second pass settles the offset when the first guess straddles a DST switch.
  let utc = wallAsUtc - pacificOffsetMs(wallAsUtc);
  utc = wallAsUtc - pacificOffsetMs(utc);
  return new Date(utc);
}

/** "2026-12-15" → "Tue, Dec 15, 2026" (calendar date, no timezone shift). */
export function formatIsoDateOnly(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
