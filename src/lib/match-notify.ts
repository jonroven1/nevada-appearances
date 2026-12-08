import { FieldValue, type Firestore } from "firebase-admin/firestore";
import {
  sendMatchCompletedAttorneyEmail,
  sendMatchCompletedFirmEmail,
  type MatchAttachmentLink,
} from "@/lib/email";
import { getAdminStorage } from "@/lib/firebase/admin";
import {
  formatCurrency,
  formatDate,
  formatFullName,
  formatUsPhoneDisplay,
} from "@/lib/utils";

const ATTACHMENT_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function hearingDateAsDate(raw: unknown): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) return raw;
  if (typeof raw === "object" && raw !== null && "toDate" in raw) {
    try {
      return (raw as { toDate: () => Date }).toDate();
    } catch {
      return null;
    }
  }
  return null;
}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

async function signedAttachmentLinks(
  attachments: unknown
): Promise<MatchAttachmentLink[]> {
  if (!Array.isArray(attachments) || attachments.length === 0) return [];

  const bucket = getAdminStorage().bucket();
  const expires = Date.now() + ATTACHMENT_LINK_TTL_MS;
  const links: MatchAttachmentLink[] = [];

  for (const raw of attachments.slice(0, 10)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const name = str(item.name) || "Document";
    const storagePath = str(item.storagePath);
    if (!storagePath) {
      links.push({ name });
      continue;
    }
    try {
      const [url] = await bucket.file(storagePath).getSignedUrl({
        action: "read",
        expires,
      });
      links.push({ name, url });
    } catch (error) {
      console.warn("Match email attachment signed URL failed:", storagePath, error);
      links.push({ name });
    }
  }

  return links;
}

/**
 * Email firm + appearance attorney with each other's contact info, case/hearing
 * details, notes, and attachment links. Idempotent via matchEmailsSentAt.
 */
export async function notifyMatchCompleted(
  db: Firestore,
  requestId: string
): Promise<void> {
  const requestRef = db.collection("appearance_requests").doc(requestId);

  const claimed = await db.runTransaction(async (tx) => {
    const snap = await tx.get(requestRef);
    if (!snap.exists) return false;
    const data = snap.data()!;
    if (data.status !== "matched") return false;
    if (data.matchEmailsSentAt) return false;
    tx.update(requestRef, {
      matchEmailsSentAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return true;
  });

  if (!claimed) return;

  const appearanceSnap = await requestRef.get();
  if (!appearanceSnap.exists) return;
  const appearance = appearanceSnap.data()!;

  const firmId = str(appearance.firmId);
  const attorneyId = str(appearance.attorneyId);
  if (!firmId || !attorneyId) {
    console.warn("Match emails skipped — missing firm or attorney id:", requestId);
    return;
  }

  const [firmSnap, attorneySnap] = await Promise.all([
    db.collection("users").doc(firmId).get(),
    db.collection("users").doc(attorneyId).get(),
  ]);

  const firm = firmSnap.data() ?? {};
  const attorney = attorneySnap.data() ?? {};

  const firmEmail = str(firm.email);
  const attorneyEmail = str(attorney.email);
  const firmContactName =
    formatFullName(str(firm.firstName), str(firm.lastName)) ||
    str(appearance.firmName) ||
    "Hiring counsel";
  const firmName =
    str(appearance.firmName) ||
    str(firm.firmName) ||
    firmContactName;
  const attorneyName =
    str(appearance.attorneyName) ||
    formatFullName(str(attorney.firstName), str(attorney.lastName)) ||
    "Appearance attorney";

  const hearing = hearingDateAsDate(appearance.hearingDate);
  const caseNumber = str(appearance.caseNumber) || undefined;
  const caseName = str(appearance.caseName) || undefined;
  const mode = appearance.isRemote ? "Remote" : "In person";
  const hearingType =
    str(appearance.hearingType) || str(appearance.appearanceType) || undefined;

  const attachments = await signedAttachmentLinks(appearance.attachments);
  const notes = str(appearance.notes);
  const budgetCents =
    typeof appearance.budgetCents === "number" ? appearance.budgetCents : 0;
  const totalCents =
    typeof appearance.totalCents === "number"
      ? appearance.totalCents
      : budgetCents;
  const depositionHours =
    typeof appearance.depositionHours === "number"
      ? appearance.depositionHours
      : undefined;

  const common = {
    requestId,
    caseNumber,
    caseName,
    caseType: str(appearance.caseType) || undefined,
    hearingType,
    appearanceMode: mode,
    hearingWhen: hearing ? formatDate(hearing) : undefined,
    county: str(appearance.county) || undefined,
    court: str(appearance.court) || undefined,
    department: str(appearance.department) || undefined,
    address: str(appearance.address) || undefined,
    depositionHours,
    notes: notes || undefined,
    attachments,
  };

  if (firmEmail.includes("@")) {
    const result = await sendMatchCompletedFirmEmail({
      to: firmEmail,
      firmName,
      attorneyName,
      attorneyEmail: attorneyEmail.includes("@") ? attorneyEmail : undefined,
      attorneyPhone: str(attorney.phone)
        ? formatUsPhoneDisplay(str(attorney.phone))
        : undefined,
      attorneyBarNumber: str(attorney.barNumber) || undefined,
      totalChargedLabel: formatCurrency(totalCents),
      ...common,
    });
    if (!result.sent) {
      console.warn("Match firm email failed:", requestId, result.error || result.skipped);
    }
  } else {
    console.warn("Match firm email skipped — no firm email:", requestId);
  }

  if (attorneyEmail.includes("@")) {
    const result = await sendMatchCompletedAttorneyEmail({
      to: attorneyEmail,
      attorneyName,
      firmName,
      firmContactName,
      firmEmail: firmEmail.includes("@") ? firmEmail : undefined,
      firmPhone: str(firm.phone)
        ? formatUsPhoneDisplay(str(firm.phone))
        : undefined,
      payoutLabel: formatCurrency(budgetCents),
      ...common,
    });
    if (!result.sent) {
      console.warn(
        "Match attorney email failed:",
        requestId,
        result.error || result.skipped
      );
    }
  } else {
    console.warn("Match attorney email skipped — no attorney email:", requestId);
  }
}
