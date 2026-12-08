/** Minimal shape shared by client Timestamp and admin Timestamp. */
export type ExpiryTimestamp = Date | { toDate: () => Date } | null | undefined;

export type ExpiryRequestLike = {
  status?: string;
  expiresAt?: ExpiryTimestamp;
};

function toDate(raw: ExpiryTimestamp): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) return raw;
  if (typeof raw.toDate === "function") {
    try {
      return raw.toDate();
    } catch {
      return null;
    }
  }
  return null;
}

/** True when an open request's expiresAt is in the past. */
export function isPastExpiry(
  request: ExpiryRequestLike,
  now: Date = new Date()
): boolean {
  if (request.status !== "open") return false;
  const expiresAt = toDate(request.expiresAt ?? null);
  if (!expiresAt || Number.isNaN(expiresAt.getTime())) return false;
  return expiresAt.getTime() <= now.getTime();
}
