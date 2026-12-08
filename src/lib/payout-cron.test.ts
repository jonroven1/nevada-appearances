import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FakeFirestore,
  FakeTimestamp,
  fakeFirestoreModule,
} from "@/lib/__fixtures__/fake-firestore";

vi.mock("firebase-admin/firestore", () => fakeFirestoreModule());

const email = vi.hoisted(() => ({
  sendReportReminderAttorneyEmail: vi.fn(async () => ({ sent: true })),
  sendOpsEventEmail: vi.fn(async () => ({ sent: true })),
  sendAppearanceReportSubmittedFirmEmail: vi.fn(async () => ({ sent: true })),
  sendPayoutDisputedAttorneyEmail: vi.fn(async () => ({ sent: true })),
  sendMatchedCancelFirmEmail: vi.fn(async () => ({ sent: true })),
  sendPayoutRefundedAttorneyEmail: vi.fn(async () => ({ sent: true })),
}));
vi.mock("@/lib/email", () => email);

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
  refunds: { create: vi.fn(async () => ({ id: "re_1", amount: 20094 })) },
}));
vi.mock("@/lib/stripe/server", () => ({ getStripe: () => stripe }));

import {
  flagPayoutDispute,
  resolvePayoutAsAdmin,
  submitAppearanceReport,
} from "@/lib/appearance-report";
import { runPayoutCron } from "@/lib/payout-cron";

const HOUR = 60 * 60 * 1000;
const HEARING = Date.parse("2026-12-15T17:00:00Z");
const h = (hours: number) => HEARING + hours * HOUR;
let db: FakeFirestore;

const reportBody = {
  appeared: true,
  outcome: "CMC held; trial set for June 2027.",
  noNextHearing: true,
  notes: "Nothing further.",
};

function seed(requestOverrides: Record<string, unknown> = {}, earningStatus = "held") {
  db = new FakeFirestore();
  db.seed("appearance_requests/req1", {
    status: "matched",
    firmId: "firm1",
    firmName: "Smith LLP",
    attorneyId: "atty1",
    attorneyName: "Alex Rivera",
    caseNumber: "24STCV00001",
    caseName: "Doe v. Roe",
    hearingDate: FakeTimestamp.fromMillis(HEARING),
    budgetCents: 17500,
    totalCents: 20094,
    stripePaymentIntentId: "pi_1",
    payoutStatus: "held",
    ...requestOverrides,
  });
  db.seed("earnings/req1", {
    attorneyId: "atty1",
    firmId: "firm1",
    amountCents: 17500,
    status: earningStatus,
    stripePaymentIntentId: "pi_1",
  });
  db.seed("users/atty1", { email: "atty@example.com", stripeConnectAccountId: "acct_atty" });
  db.seed("users/firm1", { email: "firm@example.com" });
}

const request = () => db.read("appearance_requests/req1")!;
const earning = () => db.read("earnings/req1")!;
const cron = (now: number) => runPayoutCron(db as never, now);

async function submitReport(at: number) {
  db.now = () => at;
  await submitAppearanceReport(db as never, "req1", "atty1", reportBody, at);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("rule 1: cron auto-releases 48h after the report", () => {
  it("releases exactly once when the window ends unflagged", async () => {
    seed();
    await submitReport(h(3));

    await cron(h(3) + 47 * HOUR);
    expect(stripe.transfers.create).not.toHaveBeenCalled();

    await cron(h(3) + 48 * HOUR);
    await cron(h(3) + 49 * HOUR);
    expect(stripe.transfers.create).toHaveBeenCalledTimes(1);
    expect(request().payoutStatus).toBe("released");
    expect(earning().status).toBe("paid");
  });
});

describe("rule 2: firm window anchored on the later of hearing or report", () => {
  it("accepts a flag just before 48h after a late report and rejects it after", async () => {
    seed();
    const submitted = h(30);
    await submitReport(submitted);
    expect((request().payoutEligibleAt as FakeTimestamp).toMillis()).toBe(submitted + 48 * HOUR);

    await expect(
      flagPayoutDispute(
        db as never,
        "req1",
        { actor: "firm", uid: "firm1", type: "dispute", reason: "Too late to flag." },
        submitted + 48 * HOUR
      )
    ).rejects.toThrow(/window/);

    await flagPayoutDispute(
      db as never,
      "req1",
      { actor: "firm", uid: "firm1", type: "dispute", reason: "Report is missing the ruling." },
      submitted + 48 * HOUR - 1
    );
    expect(request().payoutStatus).toBe("disputed");
  });
});

describe("rule 3: report reminders and overdue escalation", () => {
  it("sends the 24h and 72h reminders once each, then escalates to admin review once", async () => {
    seed();

    await cron(h(23));
    expect(email.sendReportReminderAttorneyEmail).not.toHaveBeenCalled();

    await cron(h(24));
    await cron(h(25));
    await cron(h(48));
    expect(email.sendReportReminderAttorneyEmail).toHaveBeenCalledTimes(1);
    expect(email.sendReportReminderAttorneyEmail).toHaveBeenLastCalledWith(
      expect.objectContaining({ to: "atty@example.com", final: false })
    );
    expect(request().reportReminder24hSentAt).toBeDefined();
    expect(request().payoutStatus).toBe("held");

    await cron(h(72));
    await cron(h(73));
    await cron(h(200));
    expect(email.sendReportReminderAttorneyEmail).toHaveBeenCalledTimes(2);
    expect(email.sendReportReminderAttorneyEmail).toHaveBeenLastCalledWith(
      expect.objectContaining({ final: true })
    );
    const adminNotices = (email.sendOpsEventEmail.mock.calls as unknown as Array<[{ type: string }]>).filter(
      ([arg]) => arg.type === "payout_admin_review"
    );
    expect(adminNotices).toHaveLength(1);
    expect(request()).toMatchObject({
      payoutStatus: "admin_review",
      adminReview: { reason: "missing_report" },
    });
    expect(earning().status).toBe("admin_review");
    expect(stripe.transfers.create).not.toHaveBeenCalled();
    expect(stripe.refunds.create).not.toHaveBeenCalled();
  });

  it("concurrent cron runs still send each reminder once", async () => {
    seed();
    await Promise.all([cron(h(24)), cron(h(24)), cron(h(24))]);
    expect(email.sendReportReminderAttorneyEmail).toHaveBeenCalledTimes(1);
  });

  it("a cron first seeing the booking after 72h skips the stale 24h reminder", async () => {
    seed();
    await cron(h(90));
    expect(email.sendReportReminderAttorneyEmail).toHaveBeenCalledTimes(1);
    expect(email.sendReportReminderAttorneyEmail).toHaveBeenCalledWith(
      expect.objectContaining({ final: true })
    );
    expect(request().reportReminder24hSkippedAt).toBeDefined();
    expect(request().reportReminder24hSentAt).toBeUndefined();
  });

  it("no reminders once the report is in", async () => {
    seed();
    await submitReport(h(2));
    await cron(h(24));
    await cron(h(72));
    expect(email.sendReportReminderAttorneyEmail).not.toHaveBeenCalled();
    expect(request().payoutStatus).not.toBe("admin_review");
  });

  it("a late report after escalation stays frozen; only an admin releases it", async () => {
    seed();
    await cron(h(72));
    expect(request().payoutStatus).toBe("admin_review");

    const noReport = await resolvePayoutAsAdmin(db as never, "req1", {
      action: "release",
      adminUid: "admin1",
    }).catch((e: Error) => e.message);
    expect(noReport).toMatch(/report/);

    await submitReport(h(80));
    expect(request().payoutStatus).toBe("admin_review");
    await cron(h(500));
    expect(stripe.transfers.create).not.toHaveBeenCalled();

    await resolvePayoutAsAdmin(db as never, "req1", { action: "release", adminUid: "admin1" });
    expect(stripe.transfers.create).toHaveBeenCalledTimes(1);
    expect(request()).toMatchObject({
      payoutStatus: "released",
      adminReview: { resolution: "released", resolvedBy: "admin1" },
    });
  });

  it("dismissing an escalation does not re-escalate or re-send reminders", async () => {
    seed();
    await cron(h(72));
    await resolvePayoutAsAdmin(db as never, "req1", { action: "dismiss", adminUid: "admin1" });
    expect(request().payoutStatus).toBe("held");
    vi.clearAllMocks();
    await cron(h(100));
    expect(email.sendReportReminderAttorneyEmail).not.toHaveBeenCalled();
    expect(request().payoutStatus).toBe("held");
  });
});

describe("rule 4: disputes are frozen for admin decision — never automatic", () => {
  it("a firm flag stops the 48h auto-release; the cron never releases or refunds it", async () => {
    seed();
    await submitReport(h(2));
    await flagPayoutDispute(
      db as never,
      "req1",
      { actor: "firm", uid: "firm1", type: "no_show", reason: "Clerk says nobody checked in." },
      h(10)
    );

    for (const hours of [50, 51, 72, 200, 2000]) await cron(h(hours));

    expect(stripe.transfers.create).not.toHaveBeenCalled();
    expect(stripe.refunds.create).not.toHaveBeenCalled();
    expect(request()).toMatchObject({ status: "completed", payoutStatus: "disputed" });
    expect(earning().status).toBe("disputed");
  });

  it("a no-show flagged before any report is never auto-refunded or escalated by the cron", async () => {
    seed();
    await flagPayoutDispute(
      db as never,
      "req1",
      { actor: "firm", uid: "firm1", type: "no_show", reason: "Attorney never appeared." },
      h(1)
    );
    for (const hours of [24, 72, 500]) await cron(h(hours));
    expect(stripe.refunds.create).not.toHaveBeenCalled();
    expect(stripe.transfers.create).not.toHaveBeenCalled();
    expect(email.sendReportReminderAttorneyEmail).not.toHaveBeenCalled();
    expect(request().payoutStatus).toBe("disputed");
  });

  it("disputed and admin_review rows past every deadline are left untouched by the cron", async () => {
    for (const payoutStatus of ["disputed", "admin_review"]) {
      seed(
        {
          status: "completed",
          payoutStatus,
          appearanceReport: {
            ...reportBody,
            nextHearingDate: null,
            attachments: [],
            submittedAt: FakeTimestamp.fromMillis(h(2)),
            submittedBy: "atty1",
          },
          payoutEligibleAt: FakeTimestamp.fromMillis(h(50)),
        },
        payoutStatus
      );
      await cron(h(5000));
      expect(request().payoutStatus).toBe(payoutStatus);
    }
    expect(stripe.transfers.create).not.toHaveBeenCalled();
    expect(stripe.refunds.create).not.toHaveBeenCalled();
  });

  it("admin refund is a full refund of the firm's charge (no amount = full)", async () => {
    seed();
    await submitReport(h(2));
    await flagPayoutDispute(
      db as never,
      "req1",
      { actor: "firm", uid: "firm1", type: "no_show", reason: "Clerk says nobody checked in." },
      h(10)
    );
    await resolvePayoutAsAdmin(db as never, "req1", { action: "refund", adminUid: "admin1" });

    expect(stripe.refunds.create).toHaveBeenCalledTimes(1);
    const [params] = stripe.refunds.create.mock.calls[0] as unknown as [Record<string, unknown>];
    expect(params).toMatchObject({ payment_intent: "pi_1" });
    expect(params).not.toHaveProperty("amount");
    expect(request()).toMatchObject({
      status: "cancelled",
      payoutStatus: "refunded",
      dispute: { resolution: "refunded", resolvedBy: "admin1" },
    });
    expect(email.sendMatchedCancelFirmEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "firm@example.com", refunded: true })
    );
    expect(email.sendPayoutRefundedAttorneyEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "atty@example.com" })
    );
    await cron(h(5000));
    expect(stripe.transfers.create).not.toHaveBeenCalled();
  });
});
