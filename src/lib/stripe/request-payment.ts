import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { notifyMatchCompleted } from "@/lib/match-notify";

export async function recordAttorneyEarning(
  db: Firestore,
  input: {
    requestId: string;
    attorneyId: string;
    firmId: string;
    amountCents: number;
    platformFeeCents: number;
    totalChargedCents: number;
    paymentIntentId: string;
    county?: string;
    court?: string;
    caseName?: string;
    hearingDate?: unknown;
    /** When false, firm was charged on-platform; transfer after Connect is ready. */
    payoutsReady?: boolean;
  }
) {
  const earningRef = db.collection("earnings").doc(input.requestId);
  const existing = await earningRef.get();
  // Webhook redelivery must not reset a later state (paid, disputed, releasing…).
  if (existing.exists) {
    return;
  }

  // Firm is charged at match; attorney payout waits for the appearance report.
  await earningRef.set(
    {
      id: input.requestId,
      requestId: input.requestId,
      attorneyId: input.attorneyId,
      firmId: input.firmId,
      amountCents: input.amountCents,
      platformFeeCents: input.platformFeeCents,
      totalChargedCents: input.totalChargedCents,
      status: "held",
      stripePaymentIntentId: input.paymentIntentId,
      county: input.county ?? null,
      court: input.court ?? null,
      caseName: input.caseName ?? null,
      hearingDate: input.hearingDate ?? null,
      createdAt: existing.exists
        ? existing.data()?.createdAt
        : FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
}

export async function markRequestMatched(
  db: Firestore,
  requestId: string,
  paymentIntentId: string,
  options?: { payoutsReady?: boolean }
) {
  const requestRef = db.collection("appearance_requests").doc(requestId);
  const requestSnap = await requestRef.get();

  if (!requestSnap.exists) return;

  const data = requestSnap.data()!;
  const status = data.status;
  if (status !== "processing" && status !== "matched") return;

  // Only the processing → matched transition initializes payout state; a
  // redelivered payment_intent.succeeded on a matched request is a no-op here.
  if (status === "processing") {
    await requestRef.update({
      status: "matched",
      stripePaymentIntentId: paymentIntentId,
      awaitingFirmPayment: false,
      payoutStatus: "held",
      payoutTransferPending: true,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  if (data.attorneyId && typeof data.budgetCents === "number") {
    await recordAttorneyEarning(db, {
      requestId,
      attorneyId: data.attorneyId,
      firmId: data.firmId,
      amountCents: data.budgetCents,
      platformFeeCents: data.platformFeeCents ?? 0,
      totalChargedCents: data.totalCents ?? data.budgetCents,
      paymentIntentId,
      county: data.county,
      court: data.court,
      caseName: data.caseName,
      hearingDate: data.hearingDate,
      payoutsReady: options?.payoutsReady,
    });
  }

  // Accept API, /charge, and payment_intent.succeeded all converge here.
  try {
    await notifyMatchCompleted(db, requestId);
  } catch (error) {
    console.error("Match notification emails failed:", requestId, error);
  }
}

export async function revertRequestPaymentFailure(
  db: Firestore,
  requestId: string,
  options?: {
    /** Only unlock if this PI is the one currently on the request (or none set). */
    paymentIntentId?: string;
  }
) {
  const requestRef = db.collection("appearance_requests").doc(requestId);
  const requestSnap = await requestRef.get();

  if (!requestSnap.exists) return;

  const data = requestSnap.data()!;
  if (data.status !== "processing") return;

  // Firm card declined / missing: attorney stays locked until they pay or cancel.
  if (data.awaitingFirmPayment) return;

  // Don't unlock from a stale failed PI after a newer charge attempt.
  if (
    options?.paymentIntentId &&
    data.stripePaymentIntentId &&
    data.stripePaymentIntentId !== options.paymentIntentId
  ) {
    return;
  }

  await requestRef.update({
    status: "open",
    attorneyId: FieldValue.delete(),
    attorneyName: FieldValue.delete(),
    acceptedAt: FieldValue.delete(),
    stripePaymentIntentId: FieldValue.delete(),
    awaitingFirmPayment: FieldValue.delete(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  const earningRef = db.collection("earnings").doc(requestId);
  const earningSnap = await earningRef.get();
  if (earningSnap.exists && earningSnap.data()?.status !== "paid") {
    await earningRef.delete();
  }
}
