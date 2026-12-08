import { formatCurrency } from "@/lib/utils";

/** Anonymized open appearance for public SEO / recruiting boards. */
export interface PublicOpenRequest {
  id: string;
  county: string;
  court: string;
  hearingType: string;
  appearanceType: string;
  isRemote: boolean;
  hearingDateLabel: string;
  feeLabel: string;
  budgetCents: number;
}

const EMPTY: PublicOpenRequest[] = [];

function formatHearingDate(value: unknown): string {
  const date =
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate: () => Date }).toDate === "function"
      ? (value as { toDate: () => Date }).toDate()
      : value instanceof Date
        ? value
        : null;

  if (!date || Number.isNaN(date.getTime())) return "Date TBD";

  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "America/Los_Angeles",
  }).format(date);
}

export type PublicOpenRequestFilters = {
  /** County key as stored on appearance_requests (e.g. "Clark"). */
  county?: string;
  /** Keep requests in any of these counties (same keys as `county`). */
  counties?: string[];
  /**
   * When set, keep requests whose hearingType contains this string
   * (case-insensitive). Filtered in memory after fetch.
   */
  hearingTypeIncludes?: string;
  limit?: number;
};

function mapPublicOpenRequest(
  id: string,
  data: Record<string, unknown>
): PublicOpenRequest {
  const budgetCents =
    typeof data.budgetCents === "number" ? data.budgetCents : 0;
  const appearanceType =
    data.appearanceType === "deposition" ? "Deposition" : "Hearing";
  const hearingType =
    typeof data.hearingType === "string" && data.hearingType.trim()
      ? data.hearingType
      : appearanceType;

  return {
    id,
    county: typeof data.county === "string" ? data.county : "Nevada",
    court: typeof data.court === "string" ? data.court : "Courthouse TBD",
    hearingType,
    appearanceType,
    isRemote: Boolean(data.isRemote),
    hearingDateLabel: formatHearingDate(data.hearingDate),
    feeLabel: budgetCents > 0 ? formatCurrency(budgetCents) : "See offer",
    budgetCents,
  };
}

/**
 * Public, anonymized open requests for the jobs board and SEO pages.
 * Omits firm, case, notes, and attachment details.
 * Returns [] when Admin credentials are unavailable (e.g. local static build).
 */
export async function getPublicOpenRequests(
  limitOrFilters: number | PublicOpenRequestFilters = 24
): Promise<PublicOpenRequest[]> {
  const filters: PublicOpenRequestFilters =
    typeof limitOrFilters === "number"
      ? { limit: limitOrFilters }
      : limitOrFilters;
  const limit = filters.limit ?? 24;

  try {
    const { getAdminDb } = await import("@/lib/firebase/admin");
    const db = getAdminDb();

    // Filter county / hearing type in memory to avoid extra composite indexes.
    const needsMemoryFilter = Boolean(
      filters.county || filters.counties?.length || filters.hearingTypeIncludes
    );
    const fetchLimit = needsMemoryFilter ? Math.max(limit * 4, 48) : limit;

    const snap = await db
      .collection("appearance_requests")
      .where("status", "==", "open")
      .orderBy("hearingDate", "asc")
      .limit(fetchLimit)
      .get();

    let results = snap.docs.map((doc) =>
      mapPublicOpenRequest(doc.id, doc.data() as Record<string, unknown>)
    );

    if (filters.county) {
      results = results.filter((r) => r.county === filters.county);
    }

    if (filters.counties?.length) {
      const allowed = new Set(filters.counties);
      results = results.filter((r) => allowed.has(r.county));
    }

    if (filters.hearingTypeIncludes) {
      const needle = filters.hearingTypeIncludes.toLowerCase();
      results = results.filter((r) =>
        r.hearingType.toLowerCase().includes(needle)
      );
    }

    return results.slice(0, limit);
  } catch {
    return EMPTY;
  }
}
