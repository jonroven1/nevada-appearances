import { FieldValue, type Firestore } from "firebase-admin/firestore";
import type Stripe from "stripe";
import {
  evaluatePayoutRelease,
  type PayoutReleaseTrigger,
  type ReleaseDecision,
} from "@/lib/payout-gating";
import {
  isStripeTransfersActive,
  retrieveRecipientAccount,
} from "@/lib/stripe/connect";
import { adminResolutionFields } from "@/lib/payout-resolution";
import { getStripe } from "@/lib/stripe/server";

export type ReleasePayoutResult =
  | { ok: true; status: "paid"; transferId: string }
  | { ok: true; status: "pending_payout"; reason: string }
  | { ok: true; status: "already_paid"; transferId?: string }
  | { ok: true; status: "in_progress" }
  | {
      ok: false;
      error: string;
      code?: Extract<ReleaseDecision, { ok: false }>["code"] | "not_found" | "stripe_error";
    };

/** Shared label tying the firm charge and the attorney transfer together. */
export function appearanceTransferGroup(requestId: string): string {
  return `appearance_${requestId}`;
}

/** A claim older than this is treated as abandoned (crashed mid-release). */
const RELEASE_CLAIM_TTL_MS = 10 * 60 * 1000;

async function findExistingTransfer(
  stripe: Stripe,
  requestId: string,
  transferGroup: string
): Promise<Stripe.Transfer | null> {
  const list = await stripe.transfers.list({
    transfer_group: transferGroup,
    limit: 10,
  });
  return (
    list.data.find(
      (t) => t.metadata?.requestId === requestId && !t.reversed
    ) ?? null
  );
}

async function chargeIdForPaymentIntent(
  stripe: Stripe,
  paymentIntentId: unknown
): Promise<{ chargeId?: string; transferGroup?: string | null }> {
  if (typeof paymentIntentId !== "string" || !paymentIntentId) return {};
  try {
    const pi = await stripe.paymentIntents.retrieve(paymentIntentId);
    const chargeId =
      typeof pi.latest_charge === "string" ? pi.latest_charge : pi.latest_charge?.id;
    return { chargeId, transferGroup: pi.transfer_group };
  } catch (error) {
    console.error("releaseAttorneyPayout: PI lookup failed", paymentIntentId, error);
    return {};
  }
}

/**
 * Transfer the attorney's held appearance fee (or late-cancellation share)
 * from the platform balance.
 *
 * Gated by `evaluatePayoutRelease` (report submitted, not disputed, review
 * window / approval rules; late-cancel shares skip the report). Safe to call repeatedly: a Firestore transaction
 * claims the release, Stripe is checked for an existing transfer in the
 * request's transfer_group, and the create call uses a stable idempotency key.
 */
export async function releaseAttorneyPayout(
  db: Firestore,
  requestId: string,
  options: {
    trigger: PayoutReleaseTrigger;
    actorUid?: string;
    now?: number;
  }
): Promise<ReleasePayoutResult> {
  const now = options.now ?? Date.now();
  const requestRef = db.collection("appearance_requests").doc(requestId);
  const earningRef = db.collection("earnings").doc(requestId);

  type Claim =
    | { kind: "result"; result: ReleasePayoutResult }
    | {
        kind: "claimed";
        appearance: Record<string, unknown>;
        earning: Record<string, unknown>;
      };

  const claim: Claim = await db.runTransaction(async (tx) => {
    const [requestSnap, earningSnap] = await Promise.all([
      tx.get(requestRef),
      tx.get(earningRef),
    ]);
    if (!requestSnap.exists) {
      return { kind: "result", result: { ok: false, code: "not_found", error: "Request not found." } };
    }
    if (!earningSnap.exists) {
      return {
        kind: "result",
        result: { ok: false, code: "not_found", error: "Earning record not found." },
      };
    }
    const appearance = requestSnap.data()!;
    const earning = earningSnap.data()!;

    if (earning.status === "paid") {
      if (appearance.payoutStatus !== "released") {
        tx.update(requestRef, {
          payoutStatus: "released",
          payoutTransferPending: false,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      return {
        kind: "result",
        result: {
          ok: true,
          status: "already_paid",
          transferId:
            typeof earning.stripeTransferId === "string"
              ? earning.stripeTransferId
              : undefined,
        },
      };
    }

    const decision = evaluatePayoutRelease({
      appearance,
      earning,
      trigger: options.trigger,
      now,
    });
    if (!decision.ok) {
      return {
        kind: "result",
        result: { ok: false, code: decision.code, error: decision.reason },
      };
    }

    const claimedAt =
      typeof earning.releaseClaimedAtMs === "number" ? earning.releaseClaimedAtMs : 0;
    if (earning.status === "releasing" && now - claimedAt < RELEASE_CLAIM_TTL_MS) {
      return { kind: "result", result: { ok: true, status: "in_progress" } };
    }

    tx.update(earningRef, {
      status: "releasing",
      releaseClaimedAtMs: now,
      updatedAt: FieldValue.serverTimestamp(),
    });

    const requestUpdate: Record<string, unknown> = {
      payoutStatus: "approved",
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (appearance.payoutStatus !== "approved") {
      requestUpdate.payoutApprovedAt = FieldValue.serverTimestamp();
      requestUpdate.payoutApprovedBy = options.actorUid ?? options.trigger;
      requestUpdate.payoutApprovalTrigger = options.trigger;
    }
    Object.assign(
      requestUpdate,
      adminResolutionFields(appearance, "released", options.actorUid ?? "admin")
    );
    tx.update(requestRef, requestUpdate);

    return { kind: "claimed", appearance, earning };
  });

  if (claim.kind === "result") return claim.result;

  const { appearance, earning } = claim;
  const amountCents = earning.amountCents as number;

  const markPending = async (reason: string): Promise<ReleasePayoutResult> => {
    await earningRef.update({
      status: "pending_payout",
      releaseClaimedAtMs: FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await requestRef.update({
      payoutTransferPending: true,
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { ok: true, status: "pending_payout", reason };
  };

  const attorneyId =
    (typeof earning.attorneyId === "string" && earning.attorneyId) ||
    (typeof appearance.attorneyId === "string" && appearance.attorneyId) ||
    "";
  if (!attorneyId) {
    await markPending("No attorney on this appearance.");
    return { ok: false, error: "No attorney on this appearance." };
  }

  const attorneySnap = await db.collection("users").doc(attorneyId).get();
  const connectAccountId = attorneySnap.data()?.stripeConnectAccountId as
    | string
    | undefined;
  if (!connectAccountId) {
    return markPending("Attorney Connect account missing.");
  }

  try {
    const recipient = await retrieveRecipientAccount(connectAccountId);
    if (!isStripeTransfersActive(recipient)) {
      return markPending("Attorney payouts not ready yet.");
    }

    const stripe = getStripe();
    const { chargeId, transferGroup: piGroup } = await chargeIdForPaymentIntent(
      stripe,
      earning.stripePaymentIntentId ?? appearance.stripePaymentIntentId
    );
    const transferGroup = piGroup || appearanceTransferGroup(requestId);

    let transfer = await findExistingTransfer(stripe, requestId, transferGroup);
    if (!transfer) {
      transfer = await stripe.transfers.create(
        {
          amount: amountCents,
          currency: "usd",
          destination: connectAccountId,
          transfer_group: transferGroup,
          // Ties the transfer to the firm's charge so it can draw on pending funds.
          ...(chargeId && piGroup ? { source_transaction: chargeId } : {}),
          metadata: {
            requestId,
            attorneyId,
            firmId: String(appearance.firmId ?? earning.firmId ?? ""),
            trigger: options.trigger,
            source:
              earning.lateCancel === true
                ? "late_cancel_share"
                : "appearance_report_release",
            ...(earning.lateCancel === true
              ? { cancellationTier: String(earning.lateCancelTier ?? "") }
              : {}),
          },
        },
        { idempotencyKey: `release-payout-${requestId}` }
      );
    }

    await earningRef.update({
      status: "paid",
      stripeTransferId: transfer.id,
      transferGroup,
      paidAt: FieldValue.serverTimestamp(),
      releaseClaimedAtMs: FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await requestRef.update({
      payoutStatus: "released",
      payoutReleasedAt: FieldValue.serverTimestamp(),
      payoutTransferPending: false,
      stripeTransferId: transfer.id,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return { ok: true, status: "paid", transferId: transfer.id };
  } catch (error) {
    console.error("releaseAttorneyPayout transfer failed:", requestId, error);
    await markPending("Transfer failed; will retry.");
    return {
      ok: false,
      code: "stripe_error",
      error:
        error instanceof Error ? error.message : "Failed to transfer attorney payout.",
    };
  }
}
