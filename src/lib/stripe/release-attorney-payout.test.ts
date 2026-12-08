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

type CreatedTransfer = {
  id: string;
  amount: number;
  destination: string;
  transfer_group?: string;
  source_transaction?: string;
  metadata: Record<string, string>;
  reversed: boolean;
};

const stripe = vi.hoisted(() => {
  const transfers: CreatedTransfer[] = [];
  return {
    transfers,
    client: {
      transfers: {
        create: vi.fn(),
        list: vi.fn(),
      },
      paymentIntents: {
        retrieve: vi.fn(async () => ({
          latest_charge: "ch_1",
          transfer_group: "appearance_req1",
        })),
      },
    },
  };
});
vi.mock("@/lib/stripe/server", () => ({ getStripe: () => stripe.client }));

import { releaseAttorneyPayout } from "@/lib/stripe/release-attorney-payout";

const HOUR = 60 * 60 * 1000;
const HEARING = Date.parse("2026-12-15T17:00:00Z");
const AFTER_WINDOW = HEARING + 100 * HOUR;

let db: FakeFirestore;

function seed(requestOverrides: Record<string, unknown> = {}, earningOverrides = {}) {
  db = new FakeFirestore();
  db.now = () => AFTER_WINDOW;
  db.seed("appearance_requests/req1", {
    status: "matched",
    firmId: "firm1",
    attorneyId: "atty1",
    hearingDate: FakeTimestamp.fromMillis(HEARING),
    budgetCents: 15000,
    stripePaymentIntentId: "pi_1",
    payoutStatus: "held",
    ...requestOverrides,
  });
  db.seed("earnings/req1", {
    requestId: "req1",
    attorneyId: "atty1",
    firmId: "firm1",
    amountCents: 15000,
    status: "held",
    stripePaymentIntentId: "pi_1",
    ...earningOverrides,
  });
  db.seed("users/atty1", { stripeConnectAccountId: "acct_atty" });
}

const report = {
  appeared: true,
  outcome: "CMC held; trial set for June 2027.",
  nextHearingDate: null,
  notes: "No further action needed.",
  attachments: [],
  submittedAt: FakeTimestamp.fromMillis(HEARING + HOUR),
  submittedBy: "atty1",
};

const reported = {
  status: "completed",
  payoutStatus: "report_submitted",
  appearanceReport: report,
  payoutEligibleAt: FakeTimestamp.fromMillis(HEARING + 49 * HOUR),
};

// Cast: the fake implements only the Firestore surface the payout code uses.
const release = (trigger: Parameters<typeof releaseAttorneyPayout>[2]["trigger"], now = AFTER_WINDOW) =>
  releaseAttorneyPayout(db as never, "req1", { trigger, now });

beforeEach(() => {
  connect.transfersActive = true;
  stripe.transfers.length = 0;
  stripe.client.transfers.create.mockReset();
  stripe.client.transfers.create.mockImplementation(async (params: Omit<CreatedTransfer, "id" | "reversed">) => {
    // Let concurrent callers interleave around the network call.
    await new Promise((r) => setTimeout(r, 5));
    const transfer = { ...params, id: `tr_${stripe.transfers.length + 1}`, reversed: false };
    stripe.transfers.push(transfer);
    return transfer;
  });
  stripe.client.transfers.list.mockReset();
  stripe.client.transfers.list.mockImplementation(async ({ transfer_group }: { transfer_group: string }) => ({
    data: stripe.transfers.filter((t) => t.transfer_group === transfer_group),
  }));
});

describe("releaseAttorneyPayout gating", () => {
  it("does not transfer before the appearance report, for any trigger", async () => {
    seed();
    for (const trigger of ["firm_approval", "admin", "review_window", "connect_ready"] as const) {
      const result = await release(trigger);
      expect(result).toMatchObject({ ok: false, code: "no_report" });
    }
    expect(stripe.client.transfers.create).not.toHaveBeenCalled();
    expect(db.read("earnings/req1")?.status).toBe("held");
  });

  it("does not auto-release before the firm review window ends", async () => {
    seed(reported);
    const result = await release("review_window", HEARING + 2 * HOUR);
    expect(result).toMatchObject({ ok: false, code: "review_window" });
    expect(stripe.client.transfers.create).not.toHaveBeenCalled();
  });

  it("creates exactly one transfer after the report, even when called repeatedly", async () => {
    seed(reported);

    const first = await release("review_window");
    const second = await release("review_window");
    const third = await release("firm_approval");

    expect(first).toEqual({ ok: true, status: "paid", transferId: "tr_1" });
    expect(second).toMatchObject({ ok: true, status: "already_paid", transferId: "tr_1" });
    expect(third).toMatchObject({ ok: true, status: "already_paid" });
    expect(stripe.client.transfers.create).toHaveBeenCalledTimes(1);

    const [params, options] = stripe.client.transfers.create.mock.calls[0];
    expect(params).toMatchObject({
      amount: 15000,
      currency: "usd",
      destination: "acct_atty",
      transfer_group: "appearance_req1",
      source_transaction: "ch_1",
      metadata: { requestId: "req1", trigger: "review_window" },
    });
    expect(options).toEqual({ idempotencyKey: "release-payout-req1" });

    expect(db.read("earnings/req1")).toMatchObject({ status: "paid", stripeTransferId: "tr_1" });
    expect(db.read("appearance_requests/req1")).toMatchObject({
      payoutStatus: "released",
      payoutTransferPending: false,
      stripeTransferId: "tr_1",
    });
  });

  it("creates one transfer when release calls race", async () => {
    seed(reported);
    const results = await Promise.all([
      release("review_window"),
      release("firm_approval"),
      release("review_window"),
    ]);
    expect(stripe.client.transfers.create).toHaveBeenCalledTimes(1);
    expect(results.filter((r) => r.ok && r.status === "paid")).toHaveLength(1);
    expect(results.every((r) => r.ok)).toBe(true);
  });

  it("recovers an existing transfer instead of creating a duplicate", async () => {
    seed(reported, { status: "pending_payout" });
    stripe.transfers.push({
      id: "tr_existing",
      amount: 15000,
      destination: "acct_atty",
      transfer_group: "appearance_req1",
      metadata: { requestId: "req1" },
      reversed: false,
    });
    const result = await release("review_window");
    expect(result).toEqual({ ok: true, status: "paid", transferId: "tr_existing" });
    expect(stripe.client.transfers.create).not.toHaveBeenCalled();
  });

  it("blocks release while disputed; only an admin decision releases", async () => {
    seed({ ...reported, payoutStatus: "disputed", dispute: { type: "no_show", reason: "x" } }, { status: "disputed" });

    for (const trigger of ["firm_approval", "review_window", "connect_ready"] as const) {
      expect(await release(trigger)).toMatchObject({ ok: false, code: "disputed" });
    }
    expect(stripe.client.transfers.create).not.toHaveBeenCalled();

    const admin = await releaseAttorneyPayout(db as never, "req1", {
      trigger: "admin",
      actorUid: "admin1",
      now: AFTER_WINDOW,
    });
    expect(admin).toMatchObject({ ok: true, status: "paid" });
    expect(stripe.client.transfers.create).toHaveBeenCalledTimes(1);
    expect(db.read("appearance_requests/req1")).toMatchObject({
      payoutStatus: "released",
      dispute: { resolution: "released", resolvedBy: "admin1" },
    });
  });

  it("holds an approved payout until Connect is ready, then releases once", async () => {
    seed(reported);
    connect.transfersActive = false;

    const pending = await release("firm_approval");
    expect(pending).toMatchObject({ ok: true, status: "pending_payout" });
    expect(stripe.client.transfers.create).not.toHaveBeenCalled();
    expect(db.read("appearance_requests/req1")?.payoutStatus).toBe("approved");
    expect(db.read("earnings/req1")?.status).toBe("pending_payout");

    connect.transfersActive = true;
    expect(await release("connect_ready")).toMatchObject({ ok: true, status: "paid" });
    expect(await release("connect_ready")).toMatchObject({ ok: true, status: "already_paid" });
    expect(stripe.client.transfers.create).toHaveBeenCalledTimes(1);
  });

  it("does not release refunded appearances", async () => {
    seed({ ...reported, status: "cancelled", payoutStatus: "refunded" }, { status: "refunded" });
    expect(await release("admin")).toMatchObject({ ok: false, code: "refunded" });
    expect(stripe.client.transfers.create).not.toHaveBeenCalled();
  });
});
