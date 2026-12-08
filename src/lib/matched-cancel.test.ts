import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FakeFirestore,
  FakeTimestamp,
  fakeFirestoreModule,
} from "@/lib/__fixtures__/fake-firestore";

vi.mock("firebase-admin/firestore", () => fakeFirestoreModule());

const connect = vi.hoisted(() => ({ transfersActive: true }));
vi.mock("@/lib/stripe/connect", () => ({
  retrieveRecipientAccount: vi.fn(async (id: string) => ({ id })),
  isStripeTransfersActive: vi.fn(() => connect.transfersActive),
}));

const notices = vi.hoisted(() => ({
  /** `cancellation` on the request doc at the moment notices were sent. */
  seen: [] as unknown[],
  readDoc: (() => undefined) as () => unknown,
  notifyMatchedCancel: vi.fn(async (): Promise<unknown> => ({
    notified: true,
    results: { firmEmail: { status: "sent" }, attorneyEmail: { status: "sent" } },
  })),
}));
vi.mock("@/lib/cancel-notices", () => ({
  notifyMatchedCancel: (...args: unknown[]) => {
    notices.seen.push(notices.readDoc());
    return (notices.notifyMatchedCancel as (...a: unknown[]) => Promise<unknown>)(...args);
  },
}));
vi.mock("@/lib/posthog-server", () => ({ captureServerAnalyticsEvent: vi.fn(async () => {}) }));

type Refund = { id: string; amount: number; status: string; metadata: Record<string, string> };
type Transfer = { id: string; amount: number; destination: string; transfer_group?: string; metadata: Record<string, string>; reversed: boolean };

const stripe = vi.hoisted(() => {
  const state = {
    refunds: [] as Refund[],
    transfers: [] as Transfer[],
    charge: { amount: 17522, amount_refunded: 0, refunded: false, transfer: null as string | null },
  };
  return {
    state,
    client: {
      paymentIntents: {
        retrieve: vi.fn(async () => ({ status: "succeeded", latest_charge: "ch_1", transfer_group: "appearance_req1" })),
      },
      charges: { retrieve: vi.fn(async () => ({ id: "ch_1", ...state.charge })) },
      refunds: {
        list: vi.fn(async () => ({ data: state.refunds })),
        create: vi.fn(async (params: { amount: number; metadata: Record<string, string> }) => {
          const refund = { id: `re_${state.refunds.length + 1}`, amount: params.amount, status: "succeeded", metadata: params.metadata };
          state.refunds.push(refund);
          state.charge.amount_refunded += params.amount;
          return refund;
        }),
      },
      transfers: {
        list: vi.fn(async ({ transfer_group }: { transfer_group: string }) => ({
          data: state.transfers.filter((t) => t.transfer_group === transfer_group),
        })),
        create: vi.fn(async (params: Omit<Transfer, "id" | "reversed">) => {
          const transfer = { ...params, id: `tr_${state.transfers.length + 1}`, reversed: false };
          state.transfers.push(transfer);
          return transfer;
        }),
      },
    },
  };
});
vi.mock("@/lib/stripe/server", () => ({ getStripe: () => stripe.client }));

import {
  CancellationTierChangedError,
  canCancelMatchedAppearance,
  cancelMatchedAppearanceRequest,
} from "@/lib/matched-cancel";
import { releaseAttorneyPayout } from "@/lib/stripe/release-attorney-payout";

const HOUR = 60 * 60 * 1000;
const HEARING = Date.parse("2026-12-29T17:00:00Z");
const ACCEPTED = HEARING - 10 * 24 * HOUR;

let db: FakeFirestore;

function seed(overrides: Record<string, unknown> = {}) {
  db = new FakeFirestore();
  db.seed("appearance_requests/req1", {
    status: "matched",
    firmId: "firm1",
    firmName: "Firm LLP",
    attorneyId: "atty1",
    attorneyName: "Pat Lee",
    caseNumber: "24STCV00001",
    hearingDate: FakeTimestamp.fromMillis(HEARING),
    acceptedAt: FakeTimestamp.fromMillis(ACCEPTED),
    appearanceType: "hearing",
    budgetCents: 15000,
    platformFeeCents: 1999,
    cardProcessingFeeCents: 523,
    totalCents: 17522,
    stripePaymentIntentId: "pi_1",
    payoutStatus: "held",
    ...overrides,
  });
  db.seed("earnings/req1", {
    requestId: "req1",
    attorneyId: "atty1",
    firmId: "firm1",
    amountCents: 15000,
    status: "held",
    stripePaymentIntentId: "pi_1",
  });
  db.seed("users/atty1", { email: "atty@example.com", stripeConnectAccountId: "acct_atty" });
  db.seed("users/firm1", { email: "firm@example.com" });
  notices.readDoc = () => db.read("appearance_requests/req1")?.cancellation;
}

const cancel = (hoursBefore: number, extra: Partial<Parameters<typeof cancelMatchedAppearanceRequest>[2]> = {}) =>
  cancelMatchedAppearanceRequest(db as never, "req1", {
    actor: "firm",
    actorUid: "firm1",
    now: HEARING - hoursBefore * HOUR,
    ...extra,
  });

beforeEach(() => {
  connect.transfersActive = true;
  stripe.state.refunds.length = 0;
  stripe.state.transfers.length = 0;
  stripe.state.charge = { amount: 17522, amount_refunded: 0, refunded: false, transfer: null };
  notices.seen.length = 0;
  vi.clearAllMocks();
});

describe("canCancelMatchedAppearance", () => {
  it("allows cancel before the start and blocks at/after it", () => {
    const hearing = new Date("2026-12-15T17:00:00Z");
    expect(canCancelMatchedAppearance(hearing, new Date("2026-12-01T03:00:00Z"))).toBe(true);
    expect(canCancelMatchedAppearance(hearing, hearing)).toBe(false);
    expect(canCancelMatchedAppearance(null)).toBe(false);
  });
});

describe("cancelMatchedAppearanceRequest", () => {
  it("more than 48h out: full refund, attorney gets nothing", async () => {
    seed();
    const result = await cancel(72);
    expect(result).toMatchObject({ tier: "full", refundAmountCents: 17522, attorneyShareCents: 0, attorneyPayoutStatus: "none" });
    expect(stripe.client.refunds.create).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 17522, metadata: expect.objectContaining({ requestId: "req1", tier: "full", attorneyShare: "0" }) }),
      { idempotencyKey: "matched-cancel-refund-req1" }
    );
    expect(stripe.client.transfers.create).not.toHaveBeenCalled();
    expect(db.read("appearance_requests/req1")).toMatchObject({
      status: "cancelled",
      payoutStatus: "refunded",
      cancellation: { state: "completed", tier: "full", attorneyShareCents: 0 },
    });
    expect(db.read("earnings/req1")?.status).toBe("refunded");
  });

  it("30h out: partial refund and the attorney's 25% transferred without a report", async () => {
    seed();
    const result = await cancel(30, { expectedTier: "late_25" });
    expect(result).toMatchObject({ tier: "late_25", refundAmountCents: 11576, attorneyShareCents: 3750, attorneyPayoutStatus: "paid" });

    expect(stripe.client.refunds.create).toHaveBeenCalledTimes(1);
    expect(stripe.client.refunds.create.mock.calls[0][0]).toMatchObject({
      payment_intent: "pi_1",
      amount: 11576,
      reverse_transfer: false,
      metadata: { requestId: "req1", tier: "late_25", attorneyShare: "3750" },
    });
    expect(stripe.client.transfers.create).toHaveBeenCalledTimes(1);
    expect(stripe.client.transfers.create.mock.calls[0][0]).toMatchObject({
      amount: 3750,
      destination: "acct_atty",
      source_transaction: "ch_1",
      metadata: { requestId: "req1", source: "late_cancel_share", cancellationTier: "late_25" },
    });

    expect(db.read("earnings/req1")).toMatchObject({
      status: "paid",
      lateCancel: true,
      amountCents: 3750,
      originalAmountCents: 15000,
    });
    expect(db.read("appearance_requests/req1")).toMatchObject({
      status: "cancelled",
      payoutStatus: "released",
      cancellation: { tier: "late_25", attorneyShareCents: 3750, firmRefundCents: 11576, attorneyPayoutStatus: "paid" },
    });

    expect(notices.notifyMatchedCancel).toHaveBeenCalledWith(db, {
      requestId: "req1",
      cancelledBy: "firm",
      refunded: true,
      refundAmountCents: 11576,
      now: HEARING - 30 * HOUR,
    });
    // Notices go out after the share transfer, so they can state it was paid.
    expect(notices.seen[0]).toMatchObject({
      state: "completed",
      tier: "late_25",
      attorneyShareCents: 3750,
      attorneySharePercent: 25,
      firmRefundCents: 11576,
      retainedPlatformFeeCents: 1999,
      retainedCardProcessingCents: 197,
      attorneyPayoutStatus: "paid",
    });
  });

  it("is idempotent: a retry creates no second refund, transfer, or notice", async () => {
    seed();
    const first = await cancel(10);
    const second = await cancel(9);
    expect(second).toMatchObject({ tier: "late_50", refundAmountCents: first.refundAmountCents, attorneyShareCents: 7500 });
    expect(stripe.client.refunds.create).toHaveBeenCalledTimes(1);
    expect(stripe.client.transfers.create).toHaveBeenCalledTimes(1);
    expect(notices.notifyMatchedCancel).toHaveBeenCalledTimes(1);
  });

  it("resumes a crashed cancellation with the tier fixed at receipt time", async () => {
    seed();
    stripe.client.charges.retrieve.mockRejectedValueOnce(new Error("network"));
    await expect(cancel(30)).rejects.toThrow("network");
    expect(db.read("appearance_requests/req1")).toMatchObject({ status: "matched", cancellation: { state: "pending", tier: "late_25" } });

    // Retried after the 24h mark: still the 25% tier received at 30h.
    const result = await cancel(20);
    expect(result).toMatchObject({ tier: "late_25", attorneyShareCents: 3750 });
    expect(stripe.client.refunds.create).toHaveBeenCalledTimes(1);
  });

  it("finds an existing refund instead of creating a duplicate", async () => {
    seed();
    stripe.state.refunds.push({
      id: "re_existing",
      amount: 11576,
      status: "succeeded",
      metadata: { requestId: "req1", reason: "firm_cancelled_matched_appearance" },
    });
    const result = await cancel(30);
    expect(result.refundId).toBe("re_existing");
    expect(stripe.client.refunds.create).not.toHaveBeenCalled();
  });

  it("holds the share until the attorney finishes payout setup, then pays it once", async () => {
    seed();
    connect.transfersActive = false;
    const result = await cancel(30);
    expect(result.attorneyPayoutStatus).toBe("pending_payout");
    expect(stripe.client.transfers.create).not.toHaveBeenCalled();
    expect(db.read("earnings/req1")).toMatchObject({ status: "pending_payout", amountCents: 3750 });
    expect(db.read("appearance_requests/req1")).toMatchObject({ payoutStatus: "approved", payoutTransferPending: true });
    expect(notices.seen[0]).toMatchObject({ attorneyPayoutStatus: "pending_payout" });

    connect.transfersActive = true;
    const flush = () => releaseAttorneyPayout(db as never, "req1", { trigger: "connect_ready" });
    expect(await flush()).toMatchObject({ ok: true, status: "paid" });
    expect(await flush()).toMatchObject({ ok: true, status: "already_paid" });
    expect(stripe.client.transfers.create).toHaveBeenCalledTimes(1);
    expect(stripe.client.transfers.create.mock.calls[0][0]).toMatchObject({ amount: 3750 });
  });

  it("aborts when the tier changed since the firm saw the quote", async () => {
    seed();
    await expect(cancel(47, { expectedTier: "full" })).rejects.toBeInstanceOf(CancellationTierChangedError);
    expect(stripe.client.refunds.create).not.toHaveBeenCalled();
    expect(db.read("appearance_requests/req1")?.status).toBe("matched");
    expect(db.read("appearance_requests/req1")?.cancellation).toBeUndefined();
  });

  it("admin override refunds in full even under 24h", async () => {
    seed();
    const result = await cancel(3, { actor: "admin", actorUid: "admin1", adminFullRefund: true });
    expect(result).toMatchObject({ tier: "admin_full", refundAmountCents: 17522, attorneyShareCents: 0 });
    expect(db.read("appearance_requests/req1")).toMatchObject({ cancelReason: "admin_cancelled_matched", cancellation: { adminOverride: true } });
  });

  it("ignores the override flag for firms", async () => {
    seed();
    const result = await cancel(3, { adminFullRefund: true });
    expect(result.tier).toBe("late_50");
  });

  it("grandfathers bookings accepted before the policy took effect", async () => {
    seed({ acceptedAt: FakeTimestamp.fromMillis(Date.parse("2026-12-08T20:00:00Z")) });
    const result = await cancel(3);
    expect(result).toMatchObject({ tier: "grandfathered", refundAmountCents: 17522, attorneyShareCents: 0 });
  });

  it("8-hour deposition cancelled under 24h: attorney gets 50% of the charged deposition fee", async () => {
    // 8h × $150/h recommended LA rate is priced upstream; here: $1,380 fee.
    seed({
      appearanceType: "deposition",
      depositionHours: 8,
      budgetCents: 138000,
      cardProcessingFeeCents: 4090,
      totalCents: 138000 + 1999 + 4090,
    });
    stripe.state.charge.amount = 144089;
    const result = await cancel(12);
    expect(result).toMatchObject({ tier: "late_50", attorneyShareCents: 69000 });
    expect(stripe.client.transfers.create.mock.calls[0][0]).toMatchObject({ amount: 69000 });
  });

  it("legacy destination charges keep the old full refund (reversing the transfer)", async () => {
    seed();
    stripe.state.charge.transfer = "tr_legacy";
    const result = await cancel(10);
    expect(result).toMatchObject({ attorneyShareCents: 0, refundAmountCents: 17522 });
    expect(result.cancellation.adjustment).toBe("legacy_destination_charge");
    expect(stripe.client.refunds.create.mock.calls[0][0]).toMatchObject({ reverse_transfer: true, amount: 17522 });
  });

  it("still completes the cancel and refund when notifications blow up", async () => {
    seed();
    notices.notifyMatchedCancel.mockRejectedValueOnce(new Error("boom"));
    const result = await cancel(30);
    expect(result).toMatchObject({ status: "cancelled", refunded: true, emails: {} });
    expect(db.read("appearance_requests/req1")?.status).toBe("cancelled");
  });

  it("admin cancels are reported to the notices as admin cancels", async () => {
    seed();
    await cancel(72, { actor: "admin", actorUid: "admin1" });
    expect(notices.notifyMatchedCancel).toHaveBeenCalledWith(db, expect.objectContaining({ cancelledBy: "admin" }));
  });

  it("refuses after the hearing starts", async () => {
    seed();
    await expect(cancel(0)).rejects.toThrow(/hearing has started/);
  });
});
