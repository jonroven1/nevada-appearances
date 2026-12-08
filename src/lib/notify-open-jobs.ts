import { Timestamp, type Firestore } from "firebase-admin/firestore";
import type { ApprovalOpenJob } from "@/lib/email";

const MAX_OPEN_JOBS = 8;

function hearingDateFrom(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate();
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate: () => Date }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate();
  }
  return new Date(value as string | number | Date);
}

/**
 * Open appearance_requests that match an attorney's in-person or remote counties.
 */
export async function findOpenJobsForAttorneyCounties(
  db: Firestore,
  counties: string[],
  remoteCounties: string[]
): Promise<ApprovalOpenJob[]> {
  const countySet = new Set(counties.filter(Boolean));
  const remoteSet = new Set(remoteCounties.filter(Boolean));
  if (countySet.size === 0 && remoteSet.size === 0) return [];

  const snap = await db
    .collection("appearance_requests")
    .where("status", "==", "open")
    .orderBy("hearingDate", "asc")
    .limit(48)
    .get();

  const jobs: ApprovalOpenJob[] = [];
  for (const doc of snap.docs) {
    const data = doc.data();
    const county = typeof data.county === "string" ? data.county : "";
    const isRemote = Boolean(data.isRemote);
    const matches = isRemote ? remoteSet.has(county) : countySet.has(county);
    if (!matches) continue;

    jobs.push({
      requestId: doc.id,
      county,
      court: typeof data.court === "string" ? data.court : "Court",
      hearingType:
        typeof data.hearingType === "string" && data.hearingType.trim()
          ? data.hearingType
          : "Appearance",
      hearingDate: hearingDateFrom(data.hearingDate),
      budgetCents:
        typeof data.budgetCents === "number" ? data.budgetCents : 0,
      isRemote,
    });

    if (jobs.length >= MAX_OPEN_JOBS) break;
  }

  return jobs;
}
