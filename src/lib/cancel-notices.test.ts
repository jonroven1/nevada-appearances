import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FakeFirestore,
  FakeTimestamp,
  fakeFirestoreModule,
} from "@/lib/__fixtures__/fake-firestore";

vi.mock("firebase-admin/firestore", () => fakeFirestoreModule());

const email = vi.hoisted(() => ({
  appUrl: () => "https://nevadaappearances.com",
  sendBrandedEmail: vi.fn<
    (input: { to: string; subject: string; bcc?: string }) => Promise<{ sent: boolean }>
  >(async () => ({ sent: true })),
  sendOpsEventEmail: vi.fn<(input: { subject: string }) => Promise<{ sent: boolean }>>(
    async () => ({ sent: true })
  ),
}));
vi.mock("@/lib/email", () => email);

const sms = vi.hoisted(() => ({
  isSmsConfigured: vi.fn(() => true),
  sendSms: vi.fn<
    (input: { to: string; body: string; optOutFooter?: boolean }) => Promise<{ sent: boolean }>
  >(async () => ({ sent: true })),
}));
vi.mock("@/lib/sms", async (importActual) => ({
  ...(await importActual<typeof import("@/lib/sms")>()),
  ...sms,
}));

const push = vi.hoisted(() => ({
  sendPushToUser: vi.fn<
    (db: unknown, input: { uid: string; title: string; body: string; path: string }) => Promise<{
      sent: number;
    }>
  >(async () => ({ sent: 1 })),
}));
vi.mock("@/lib/push", () => push);

const posthog = vi.hoisted(() => ({ captureServerException: vi.fn(async () => {}) }));
vi.mock("@/lib/posthog-server", () => posthog);

import {
  buildAttorneyCancelPush,
  buildAttorneyCancelSms,
  buildCancelNoticeContext,
  isUrgentCancel,
  notifyMatchedCancel,
  renderAttorneyCancelEmail,
  renderFirmCancelEmail,
} from "@/lib/cancel-notices";

// The real Dec 7 West Themis case: cancelled ~21h before a 1:00 PM PT hearing.
const HEARING = Date.parse("2026-12-08T21:00:00Z");
const CANCELLED_AT = Date.parse("2026-12-07T23:51:34Z");
const HOUR = 60 * 60 * 1000;

const appearance = {
  status: "cancelled",
  firmId: "firm1",
  firmName: "West Themis Law PC",
  attorneyId: "atty1",
  attorneyName: "Matthew Rabban",
  caseName: "Chen v. Luo, et al.",
  caseNumber: "2:26-ap-01269-DS",
  court: "U.S. Bankruptcy Court – Las Vegas (Foley Federal Building)",
  department: "Courtroom 1639 (Hon. Deborah J. Saltzman)",
  address: "300 Las Vegas Blvd. South, Las Vegas, NV 89101",
  hearingDate: FakeTimestamp.fromMillis(HEARING),
  totalCents: 22667,
};

function context(now = CANCELLED_AT) {
  return buildCancelNoticeContext({
    requestId: "req1",
    appearance,
    cancelledBy: "firm",
    refunded: true,
    refundAmountCents: 22667,
    now,
  });
}

let db: FakeFirestore;

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.ADMIN_ALERT_PHONE;
  db = new FakeFirestore();
  db.seed("appearance_requests/req1", appearance);
  db.seed("users/atty1", {
    email: "atty@example.com",
    firstName: "Matthew",
    phone: "8185550100",
    smsAlertsEnabled: true,
  });
  db.seed("users/firm1", { email: "firm@example.com", firstName: "Karen", lastName: "Tso" });
});

describe("cancel notice content", () => {
  it("flags hearings within 24 hours as urgent", () => {
    expect(isUrgentCancel(FakeTimestamp.fromMillis(HEARING), CANCELLED_AT)).toBe(true);
    expect(isUrgentCancel(FakeTimestamp.fromMillis(HEARING), HEARING - 25 * HOUR)).toBe(false);
    expect(isUrgentCancel(FakeTimestamp.fromMillis(HEARING), HEARING + HOUR)).toBe(false);
    expect(isUrgentCancel(null, CANCELLED_AT)).toBe(false);
  });

  it("attorney email has every case detail, PT time, do-not-appear, and the apology", () => {
    const { subject, email: rendered } = renderAttorneyCancelEmail(context(), "Matthew");

    expect(subject).toBe(
      "Cancelled: URGENT — do not appear — Chen v. Luo, et al. (2:26-ap-01269-DS), Tue, Dec 8, 2026, 1:00 PM PT"
    );
    const text = rendered.text;
    for (const expected of [
      "Hi Matthew,",
      "URGENT: this hearing is less than 24 hours away.",
      "West Themis Law PC has cancelled the appearance you accepted.",
      "PLEASE DO NOT APPEAR.",
      "Case name: Chen v. Luo, et al.",
      "Case number: 2:26-ap-01269-DS",
      "Court: U.S. Bankruptcy Court – Las Vegas (Foley Federal Building)",
      "Courtroom: Courtroom 1639 (Hon. Deborah J. Saltzman)",
      "Hearing (PT): Tue, Dec 8, 2026, 1:00 PM PT",
      "No appearance report is needed",
      "no late-cancellation payment applies",
      "We apologize for any late notice",
      "Best regards,\nNevada Appearances\ninfo@nevadaappearances.com",
    ]) {
      expect(text).toContain(expected);
    }
    expect(rendered.html).toContain("Please do not appear.");
  });

  it("drops the urgent flag when the hearing is more than 24 hours out", () => {
    const { subject, email: rendered } = renderAttorneyCancelEmail(
      context(HEARING - 3 * 24 * HOUR),
      "Matthew"
    );
    expect(subject.startsWith("Cancelled: do not appear — ")).toBe(true);
    expect(rendered.text).not.toContain("URGENT");
  });

  it("names Nevada Appearances as the canceller for admin cancels", () => {
    const ctx = { ...context(), cancelledBy: "admin" as const };
    expect(renderAttorneyCancelEmail(ctx, "Matthew").email.text).toContain(
      "Nevada Appearances has cancelled the appearance you accepted."
    );
  });

  it("firm confirmation shows the refund amount and case", () => {
    const { subject, email: rendered } = renderFirmCancelEmail(context(), "Karen Tso");
    expect(subject).toBe("Cancelled: Chen v. Luo, et al. (2:26-ap-01269-DS) — $226.67 refunded");
    expect(rendered.text).toContain("A full refund of $226.67 has been issued");
    expect(rendered.text).toContain("We've told Matthew Rabban not to appear.");
  });

  it("SMS and push are short, urgent-flagged, and the SMS stays GSM-7 ASCII", () => {
    const body = buildAttorneyCancelSms(context());
    expect(body).toMatch(/^Nevada Appearances: URGENT - CANCELLED - please do not appear\./);
    expect(body).toContain("Tue, Dec 8, 2026, 1:00 PM PT");
    expect(body).toContain("https://nevadaappearances.com/requests/req1");
    expect(body.replace("–", "")).toMatch(/^[\x20-\x7e]*$/);

    expect(buildAttorneyCancelPush(context())).toEqual({
      title: "URGENT: Cancelled: do not appear",
      body: "Chen v. Luo, et al. (2:26-ap-01269-DS) · Tue, Dec 8, 2026, 1:00 PM PT. No appearance report needed.",
      path: "/requests/req1",
    });
  });
});

describe("late-cancellation notices", () => {
  // $150 fee cancelled 21h out → 50%: attorney $75.00, firm refunded $77.18 of $175.22.
  const lateCancellation = {
    state: "completed",
    tier: "late_50",
    attorneySharePercent: 50,
    attorneyShareCents: 7500,
    appearanceFeeCents: 15000,
    totalChargedCents: 17522,
    firmRefundCents: 7718,
    retainedPlatformFeeCents: 1999,
    retainedCardProcessingCents: 305,
    attorneyPayoutStatus: "paid",
  };
  const lateContext = (overrides: Record<string, unknown> = {}) =>
    buildCancelNoticeContext({
      requestId: "req1",
      appearance: { ...appearance, cancellation: { ...lateCancellation, ...overrides } },
      cancelledBy: "firm",
      refunded: true,
      refundAmountCents: 7718,
      now: CANCELLED_AT,
    });

  it("attorney email states the late-cancellation payment instead of 'fee hold released'", () => {
    const text = renderAttorneyCancelEmail(lateContext(), "Matthew").email.text;
    expect(text).toContain(
      "you'll receive a $75.00 late-cancellation payment (50% of the $150.00 appearance fee). It has been sent to your Stripe account."
    );
    expect(text).not.toContain("fee hold");
  });

  it("tells the attorney to finish payout setup when the share is held", () => {
    const ctx = lateContext({ attorneyPayoutStatus: "pending_payout" });
    expect(renderAttorneyCancelEmail(ctx, "Matthew").email.text).toContain("Finish your Stripe payout setup");
    expect(buildAttorneyCancelSms(ctx)).toContain("(finish payout setup to get it)");
  });

  it("SMS and push state the payment amount (SMS stays ASCII)", () => {
    const body = buildAttorneyCancelSms(lateContext());
    expect(body).toContain("No appearance report needed. You'll receive a $75.00 late-cancel payment.");
    expect(body).not.toContain("fee hold");
    expect(body.replace("–", "")).toMatch(/^[\x20-\x7e]*$/);
    expect(buildAttorneyCancelPush(lateContext()).body).toContain("You'll receive $75.00 for the late cancellation.");
  });

  it("firm confirmation shows the partial refund, the attorney's share, and the fees kept", () => {
    const { subject, email: rendered } = renderFirmCancelEmail(lateContext(), "Karen Tso");
    expect(subject).toBe(
      "Cancelled: Chen v. Luo, et al. (2:26-ap-01269-DS) — $77.18 refunded (late cancellation)"
    );
    const text = rendered.text;
    expect(text).toContain("Of your $175.22 charge, $77.18 has been refunded");
    expect(text).toContain("Matthew Rabban receives $75.00 (50% of the appearance fee)");
    expect(text).toContain("($23.04) are not refunded");
    expect(text).toContain("Attorney late-cancellation payment: $75.00");
    expect(text).not.toContain("A full refund");
  });

  it("full-refund cancellations keep the full-refund wording", () => {
    const ctx = lateContext({ tier: "full", attorneySharePercent: 0, attorneyShareCents: 0 });
    expect(ctx.lateCancel).toBeNull();
    expect(renderFirmCancelEmail(ctx, "Karen").email.text).toContain("A full refund of $77.18");
    expect(buildAttorneyCancelSms(ctx)).toContain("No late-cancel payment applies.");
  });

  it("ops notice records the tier and the attorney share", async () => {
    db.seed("appearance_requests/req1", { ...appearance, cancellation: lateCancellation });
    await notifyMatchedCancel(db as never, {
      requestId: "req1",
      cancelledBy: "firm",
      refunded: true,
      refundAmountCents: 7718,
      now: CANCELLED_AT,
    });
    const ops = email.sendOpsEventEmail.mock.calls[0][0] as unknown as { lines: [string, string][] };
    expect(ops.lines).toEqual(
      expect.arrayContaining([
        ["Refund", "$77.18"],
        ["Attorney late-cancel share", "$75.00 (transferred)"],
      ])
    );
  });
});

describe("notifyMatchedCancel", () => {
  const run = () =>
    notifyMatchedCancel(db as never, {
      requestId: "req1",
      cancelledBy: "firm",
      refunded: true,
      refundAmountCents: 22667,
      now: CANCELLED_AT,
    });

  it("emails, texts and pushes the attorney, emails the firm, and alerts ops", async () => {
    const outcome = await run();

    expect(outcome).toMatchObject({
      notified: true,
      results: {
        attorneyEmail: { status: "sent" },
        attorneySms: { status: "sent" },
        attorneyPush: { status: "sent" },
        firmEmail: { status: "sent" },
        opsEmail: { status: "sent" },
        adminSms: { status: "skipped" },
      },
    });

    const [attorneyMail, firmMail] = email.sendBrandedEmail.mock.calls.map(([input]) => input);
    expect(attorneyMail).toMatchObject({
      to: "atty@example.com",
      bcc: "info@nevadaappearances.com",
    });
    expect(attorneyMail.subject.startsWith("Cancelled: URGENT")).toBe(true);
    expect(firmMail).toMatchObject({ to: "firm@example.com", bcc: "info@nevadaappearances.com" });

    expect(sms.sendSms).toHaveBeenCalledWith({
      to: "8185550100",
      body: expect.stringContaining("please do not appear"),
    });
    expect(push.sendPushToUser).toHaveBeenCalledWith(
      db,
      expect.objectContaining({ uid: "atty1", path: "/requests/req1" })
    );
    expect(email.sendOpsEventEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "request_cancelled",
        subject: expect.stringContaining("URGENT"),
      })
    );

    expect(db.read("appearance_requests/req1")?.cancelNotices).toMatchObject({
      cancelledBy: "firm",
      urgent: true,
      attorneyEmail: "sent",
      attorneySms: "sent",
      attorneyPush: "sent: 1 device(s)",
      firmEmail: "sent",
    });
  });

  it("is idempotent when the cancel is retried", async () => {
    await run();
    const again = await run();

    expect(again).toEqual({ notified: false, reason: "already_notified" });
    expect(email.sendBrandedEmail).toHaveBeenCalledTimes(2);
    expect(sms.sendSms).toHaveBeenCalledTimes(1);
    expect(push.sendPushToUser).toHaveBeenCalledTimes(1);
    expect(email.sendOpsEventEmail).toHaveBeenCalledTimes(1);
  });

  it("concurrent cancels still send once", async () => {
    const results = await Promise.all([run(), run()]);
    expect(results.filter((r) => r.notified)).toHaveLength(1);
    expect(sms.sendSms).toHaveBeenCalledTimes(1);
  });

  it("skips SMS without opt-in, a phone, or Twilio config", async () => {
    db.seed("users/atty1", { email: "atty@example.com", phone: "8185550100" });
    const outcome = await run();
    expect(outcome).toMatchObject({
      results: { attorneySms: { status: "skipped", detail: "not opted in to SMS" } },
    });
    expect(sms.sendSms).not.toHaveBeenCalled();

    db.seed("appearance_requests/req2", appearance);
    sms.isSmsConfigured.mockReturnValueOnce(false);
    const unconfigured = await notifyMatchedCancel(db as never, {
      requestId: "req2",
      cancelledBy: "firm",
      refunded: true,
      now: CANCELLED_AT,
    });
    expect(unconfigured).toMatchObject({
      results: { attorneySms: { status: "skipped", detail: "Twilio not configured" } },
    });
  });

  it("one failing channel does not stop the others, and failures go to PostHog", async () => {
    email.sendBrandedEmail.mockImplementationOnce(async () => {
      throw new Error("Resend timeout");
    });
    sms.sendSms.mockResolvedValueOnce({ sent: false, error: "Twilio 21610" } as never);

    const outcome = await run();

    expect(outcome).toMatchObject({
      notified: true,
      results: {
        attorneyEmail: { status: "failed", detail: "Resend timeout" },
        attorneySms: { status: "failed", detail: "Twilio 21610" },
        attorneyPush: { status: "sent" },
        firmEmail: { status: "sent" },
        opsEmail: { status: "sent" },
      },
    });
    expect(posthog.captureServerException).toHaveBeenCalledTimes(2);
    expect(posthog.captureServerException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({
        properties: expect.objectContaining({ requestId: "req1", channel: "attorneyEmail" }),
      })
    );
  });

  it("never throws, even if Firestore fails", async () => {
    const broken = {
      collection: () => ({ doc: () => ({}) }),
      runTransaction: async () => {
        throw new Error("Firestore unavailable");
      },
    };
    await expect(
      notifyMatchedCancel(broken as never, { requestId: "req1", cancelledBy: "firm", refunded: true })
    ).resolves.toEqual({ notified: false, reason: "error" });
    expect(posthog.captureServerException).toHaveBeenCalled();
  });

  it("texts ADMIN_ALERT_PHONE only for urgent cancels", async () => {
    process.env.ADMIN_ALERT_PHONE = "3105550199";
    await run();
    expect(sms.sendSms).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "+13105550199",
        optOutFooter: false,
        body: expect.stringContaining("URGENT matched cancel"),
      })
    );

    vi.clearAllMocks();
    db.seed("appearance_requests/req3", appearance);
    const calm = await notifyMatchedCancel(db as never, {
      requestId: "req3",
      cancelledBy: "firm",
      refunded: true,
      now: HEARING - 3 * 24 * HOUR,
    });
    expect(calm).toMatchObject({ results: { adminSms: { status: "skipped", detail: "not urgent" } } });
    expect(sms.sendSms).toHaveBeenCalledTimes(1);
  });
});
