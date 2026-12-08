import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FakeFirestore,
  FakeTimestamp,
  fakeFirestoreModule,
} from "@/lib/__fixtures__/fake-firestore";

vi.mock("firebase-admin/firestore", () => fakeFirestoreModule());

const email = vi.hoisted(() => ({
  sendAppearanceReportSubmittedFirmEmail: vi.fn(async () => ({ sent: true })),
  sendPayoutDisputedAttorneyEmail: vi.fn(async () => ({ sent: true })),
  sendMatchedCancelFirmEmail: vi.fn(async () => ({ sent: true })),
  sendPayoutRefundedAttorneyEmail: vi.fn(async () => ({ sent: true })),
  sendOpsEventEmail: vi.fn(async () => ({ sent: true })),
}));
vi.mock("@/lib/email", () => email);

const notices = vi.hoisted(() => ({
  notifyMatchedCancel: vi.fn(async () => ({ notified: true, results: {} })),
}));
vi.mock("@/lib/cancel-notices", () => notices);

vi.mock("@/lib/stripe/connect", () => ({
  retrieveRecipientAccount: vi.fn(async (id: string) => ({ id })),
  isStripeTransfersActive: vi.fn(() => true),
}));

const stripe = vi.hoisted(() => ({
  transfers: {
    create: vi.fn(async () => ({ id: "tr_1" })),
    list: vi.fn(async () => ({ data: [] })),
  },
  paymentIntents: {
    retrieve: vi.fn(async () => ({ latest_charge: "ch_1", transfer_group: "appearance_req1" })),
  },
  refunds: { create: vi.fn(async () => ({ id: "re_1", amount: 17771 })) },
}));
vi.mock("@/lib/stripe/server", () => ({ getStripe: () => stripe }));

import {
  flagPayoutDispute,
  resolvePayoutAsAdmin,
  submitAppearanceReport,
} from "@/lib/appearance-report";
import { releaseAttorneyPayout } from "@/lib/stripe/release-attorney-payout";

const HOUR = 60 * 60 * 1000;
const HEARING = Date.parse("2026-12-15T17:00:00Z");
let db: FakeFirestore;

const body = {
  appeared: true,
  outcome: "Demurrer overruled; answer due in 20 days.",
  nextHearingDate: "2027-02-10",
  notes: "Judge asked for a joint statement before the CMC.",
  attachments: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  db = new FakeFirestore();
  db.now = () => HEARING + 2 * HOUR;
  db.seed("appearance_requests/req1", {
    status: "matched",
    firmId: "firm1",
    firmName: "Smith LLP",
    attorneyId: "atty1",
    attorneyName: "Alex Attorney",
    caseNumber: "24STCV00001",
    caseName: "Doe v. Roe",
    hearingDate: FakeTimestamp.fromMillis(HEARING),
    budgetCents: 15000,
    totalCents: 17771,
    stripePaymentIntentId: "pi_1",
    payoutStatus: "held",
  });
  db.seed("earnings/req1", {
    attorneyId: "atty1",
    firmId: "firm1",
    amountCents: 15000,
    status: "held",
    stripePaymentIntentId: "pi_1",
  });
  db.seed("users/firm1", { email: "firm@example.com" });
  db.seed("users/atty1", { email: "atty@example.com", stripeConnectAccountId: "acct_atty" });
  db.seed("attorneys_public/atty1", { completedAppearances: 3 });
  db.seed("firms_public/firm1", { completedAppearances: 1 });
});

describe("appearance report flow", () => {
  it("submitting the report completes the request, starts the review window, and emails the firm", async () => {
    const now = HEARING + 2 * HOUR;
    const result = await submitAppearanceReport(db as never, "req1", "atty1", body, now);

    expect(result.payoutStatus).toBe("report_submitted");
    const request = db.read("appearance_requests/req1")!;
    expect(request).toMatchObject({
      status: "completed",
      payoutStatus: "report_submitted",
      appearanceReport: { appeared: true, nextHearingDate: "2027-02-10", submittedBy: "atty1" },
    });
    expect((request.payoutEligibleAt as FakeTimestamp).toMillis()).toBe(now + 48 * HOUR);
    expect(db.read("attorneys_public/atty1")?.completedAppearances).toBe(4);
    expect(db.read("earnings/req1")?.status).toBe("report_submitted");
    expect(email.sendAppearanceReportSubmittedFirmEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "firm@example.com", outcome: body.outcome })
    );
    expect(stripe.transfers.create).not.toHaveBeenCalled();
  });

  it("rejects a report from someone other than the assigned attorney", async () => {
    await expect(
      submitAppearanceReport(db as never, "req1", "intruder", body, HEARING + HOUR)
    ).rejects.toThrow(/assigned/);
  });

  it("a firm no-show flag blocks release; admin refund returns the charge without a transfer", async () => {
    await submitAppearanceReport(db as never, "req1", "atty1", body, HEARING + 2 * HOUR);
    await flagPayoutDispute(
      db as never,
      "req1",
      { actor: "firm", uid: "firm1", type: "no_show", reason: "Clerk says nobody checked in." },
      HEARING + 3 * HOUR
    );

    expect(db.read("appearance_requests/req1")).toMatchObject({
      payoutStatus: "disputed",
      dispute: { type: "no_show", flaggedByRole: "firm" },
    });
    expect(db.read("earnings/req1")?.status).toBe("disputed");
    expect(email.sendPayoutDisputedAttorneyEmail).toHaveBeenCalled();

    const auto = await releaseAttorneyPayout(db as never, "req1", {
      trigger: "review_window",
      now: HEARING + 100 * HOUR,
    });
    expect(auto).toMatchObject({ ok: false, code: "disputed" });

    const refunded = await resolvePayoutAsAdmin(db as never, "req1", {
      action: "refund",
      adminUid: "admin1",
    });
    expect(refunded).toMatchObject({ payoutStatus: "refunded", refundId: "re_1" });
    expect(stripe.refunds.create).toHaveBeenCalledWith(
      expect.objectContaining({ payment_intent: "pi_1" }),
      { idempotencyKey: "payout-dispute-refund-req1" }
    );
    expect(db.read("appearance_requests/req1")).toMatchObject({
      status: "cancelled",
      payoutStatus: "refunded",
      dispute: { resolution: "refunded" },
    });
    expect(db.read("earnings/req1")?.status).toBe("refunded");
    expect(db.read("attorneys_public/atty1")?.completedAppearances).toBe(3);
    expect(stripe.transfers.create).not.toHaveBeenCalled();
    expect(notices.notifyMatchedCancel).not.toHaveBeenCalled();
    expect(email.sendPayoutRefundedAttorneyEmail).toHaveBeenCalled();
  });

  it("an admin refund before the hearing sends the do-not-appear cancel notices", async () => {
    const refunded = await resolvePayoutAsAdmin(db as never, "req1", {
      action: "refund",
      adminUid: "admin1",
      now: HEARING - 5 * HOUR,
    });

    expect(refunded).toMatchObject({ payoutStatus: "refunded", refundId: "re_1" });
    expect(db.read("appearance_requests/req1")?.status).toBe("cancelled");
    expect(notices.notifyMatchedCancel).toHaveBeenCalledWith(db, {
      requestId: "req1",
      cancelledBy: "admin",
      refunded: true,
      refundAmountCents: 17771,
      now: HEARING - 5 * HOUR,
    });
    expect(email.sendPayoutRefundedAttorneyEmail).not.toHaveBeenCalled();
    expect(email.sendMatchedCancelFirmEmail).not.toHaveBeenCalled();
  });

  it("dismissing a flag returns the payout to the normal schedule", async () => {
    await submitAppearanceReport(db as never, "req1", "atty1", body, HEARING + 2 * HOUR);
    await flagPayoutDispute(
      db as never,
      "req1",
      { actor: "firm", uid: "firm1", type: "dispute", reason: "Report seems incomplete." },
      HEARING + 3 * HOUR
    );
    await resolvePayoutAsAdmin(db as never, "req1", { action: "dismiss", adminUid: "admin1" });

    expect(db.read("appearance_requests/req1")?.payoutStatus).toBe("report_submitted");
    const released = await releaseAttorneyPayout(db as never, "req1", {
      trigger: "review_window",
      now: HEARING + 100 * HOUR,
    });
    expect(released).toMatchObject({ ok: true, status: "paid" });
    expect(stripe.transfers.create).toHaveBeenCalledTimes(1);
  });
});
