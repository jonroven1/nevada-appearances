import { describe, expect, it } from "vitest";
import {
  disputeFlagError,
  evaluatePayoutRelease,
  hasCompleteReport,
  firmFlagDeadline,
  overdueReportActions,
  reportSubmissionError,
  validateAppearanceReport,
} from "@/lib/payout-gating";

const HOUR = 60 * 60 * 1000;
const HEARING = Date.parse("2026-12-15T17:00:00Z");
const ctx = { requestId: "req1", attorneyId: "atty1" };

const validBody = {
  appeared: true,
  outcome: "CMC held; trial set for June 2027.",
  nextHearingDate: "2027-06-01",
  notes: "Opposing counsel requested mediation.",
};

const report = {
  appeared: true,
  outcome: validBody.outcome,
  nextHearingDate: validBody.nextHearingDate,
  notes: validBody.notes,
  attachments: [],
  submittedAt: { toMillis: () => HEARING + HOUR },
  submittedBy: "atty1",
};

function appearance(overrides: Record<string, unknown> = {}) {
  return {
    status: "matched",
    firmId: "firm1",
    attorneyId: "atty1",
    hearingDate: { toMillis: () => HEARING },
    payoutStatus: "held",
    ...overrides,
  };
}

const heldEarning = { status: "held", amountCents: 15000 };

describe("validateAppearanceReport", () => {
  it("accepts a complete report", () => {
    const result = validateAppearanceReport(validBody, ctx);
    expect(result.ok).toBe(true);
  });

  it("requires appearance confirmation", () => {
    const result = validateAppearanceReport({ ...validBody, appeared: false }, ctx);
    expect(result.ok).toBe(false);
  });

  it("requires an outcome summary and notes", () => {
    expect(validateAppearanceReport({ ...validBody, outcome: "ok" }, ctx).ok).toBe(false);
    expect(validateAppearanceReport({ ...validBody, notes: "  " }, ctx).ok).toBe(false);
  });

  it("requires a next hearing date or an explicit none", () => {
    expect(validateAppearanceReport({ ...validBody, nextHearingDate: "" }, ctx).ok).toBe(false);
    expect(
      validateAppearanceReport({ ...validBody, nextHearingDate: "", noNextHearing: true }, ctx)
    ).toMatchObject({ ok: true, value: { nextHearingDate: null } });
    expect(validateAppearanceReport({ ...validBody, nextHearingDate: "2027-02-30" }, ctx).ok).toBe(
      false
    );
  });

  it("only accepts attachments uploaded under this request + attorney", () => {
    const good = {
      name: "minute-order.pdf",
      storagePath: "appearance-reports/req1/atty1/1-0-minute-order.pdf",
      contentType: "application/pdf",
      sizeBytes: 2048,
    };
    expect(validateAppearanceReport({ ...validBody, attachments: [good] }, ctx).ok).toBe(true);
    expect(
      validateAppearanceReport(
        { ...validBody, attachments: [{ ...good, storagePath: "uploads/firm1/x/a.pdf" }] },
        ctx
      ).ok
    ).toBe(false);
  });
});

describe("reportSubmissionError", () => {
  it("blocks anyone but the assigned attorney", () => {
    expect(
      reportSubmissionError({ appearance: appearance(), uid: "someone", now: HEARING + HOUR })
    ).toMatch(/assigned/);
  });

  it("blocks submission before the appearance start time", () => {
    expect(
      reportSubmissionError({ appearance: appearance(), uid: "atty1", now: HEARING - 1 })
    ).toMatch(/start time/);
    expect(
      reportSubmissionError({ appearance: appearance(), uid: "atty1", now: HEARING })
    ).toBeNull();
  });

  it("blocks a second report", () => {
    expect(
      reportSubmissionError({
        appearance: appearance({ status: "completed", appearanceReport: report }),
        uid: "atty1",
        now: HEARING + HOUR,
      })
    ).toMatch(/already/);
  });
});

describe("disputeFlagError", () => {
  it("lets the firm flag a no-show after the hearing starts", () => {
    expect(
      disputeFlagError({ appearance: appearance(), actor: "firm", uid: "firm1", now: HEARING + 1 })
    ).toBeNull();
  });

  it("sends the firm to cancel before the hearing", () => {
    expect(
      disputeFlagError({ appearance: appearance(), actor: "firm", uid: "firm1", now: HEARING - 1 })
    ).toMatch(/cancel/);
  });

  it("blocks flagging after release and double-flagging", () => {
    expect(
      disputeFlagError({
        appearance: appearance({ payoutStatus: "released" }),
        actor: "admin",
        uid: "admin",
        now: HEARING + 1,
      })
    ).toMatch(/already released/);
    expect(
      disputeFlagError({
        appearance: appearance({ payoutStatus: "disputed" }),
        actor: "firm",
        uid: "firm1",
        now: HEARING + 1,
      })
    ).toMatch(/review/);
  });
});

describe("evaluatePayoutRelease", () => {
  const base = { now: HEARING + 100 * HOUR };

  it("never releases before the report, for any trigger", () => {
    for (const trigger of ["firm_approval", "admin", "review_window", "connect_ready"] as const) {
      expect(
        evaluatePayoutRelease({ ...base, appearance: appearance(), earning: heldEarning, trigger })
      ).toMatchObject({ ok: false, code: "no_report" });
    }
  });

  it("releases on firm approval once the report is in", () => {
    expect(
      evaluatePayoutRelease({
        ...base,
        appearance: appearance({ status: "completed", payoutStatus: "report_submitted", appearanceReport: report }),
        earning: heldEarning,
        trigger: "firm_approval",
      })
    ).toEqual({ ok: true });
  });

  it("waits out the review window for automatic release", () => {
    const reported = appearance({
      status: "completed",
      payoutStatus: "report_submitted",
      appearanceReport: report,
      payoutEligibleAt: { toMillis: () => HEARING + 49 * HOUR },
    });
    expect(
      evaluatePayoutRelease({ ...base, now: HEARING + 48 * HOUR, appearance: reported, earning: heldEarning, trigger: "review_window" })
    ).toMatchObject({ ok: false, code: "review_window" });
    expect(
      evaluatePayoutRelease({ ...base, now: HEARING + 49 * HOUR, appearance: reported, earning: heldEarning, trigger: "review_window" })
    ).toEqual({ ok: true });
  });

  it("blocks disputed payouts except for an admin decision", () => {
    const disputed = appearance({ status: "completed", payoutStatus: "disputed", appearanceReport: report });
    for (const trigger of ["firm_approval", "review_window", "connect_ready"] as const) {
      expect(
        evaluatePayoutRelease({ ...base, appearance: disputed, earning: { ...heldEarning, status: "disputed" }, trigger })
      ).toMatchObject({ ok: false, code: "disputed" });
    }
    expect(
      evaluatePayoutRelease({ ...base, appearance: disputed, earning: heldEarning, trigger: "admin" })
    ).toEqual({ ok: true });
  });

  it("refuses paid, refunded, and cancelled payouts", () => {
    const reported = appearance({ status: "completed", appearanceReport: report, payoutStatus: "report_submitted" });
    expect(
      evaluatePayoutRelease({ ...base, appearance: reported, earning: { ...heldEarning, status: "paid" }, trigger: "admin" })
    ).toMatchObject({ code: "already_paid" });
    expect(
      evaluatePayoutRelease({ ...base, appearance: { ...reported, status: "cancelled" }, earning: heldEarning, trigger: "admin" })
    ).toMatchObject({ code: "refunded" });
  });

  it("connect_ready only flushes already-approved payouts", () => {
    const reported = appearance({ status: "completed", appearanceReport: report, payoutStatus: "report_submitted" });
    expect(
      evaluatePayoutRelease({ ...base, appearance: reported, earning: heldEarning, trigger: "connect_ready" })
    ).toMatchObject({ code: "not_approved" });
    expect(
      evaluatePayoutRelease({ ...base, appearance: { ...reported, payoutStatus: "approved" }, earning: heldEarning, trigger: "connect_ready" })
    ).toEqual({ ok: true });
  });
});

describe("evaluatePayoutRelease — late-cancellation share", () => {
  const cancelled = appearance({ status: "cancelled", payoutStatus: "approved" });
  const share = { status: "held", amountCents: 3750, lateCancel: true };
  const now = HEARING - 30 * HOUR;

  it("releases the share without a report once the booking is cancelled", () => {
    expect(evaluatePayoutRelease({ appearance: cancelled, earning: share, trigger: "late_cancel", now })).toEqual({ ok: true });
    expect(evaluatePayoutRelease({ appearance: cancelled, earning: share, trigger: "connect_ready", now })).toEqual({ ok: true });
  });

  it("does not pay a share before the cancellation completes, or twice", () => {
    expect(
      evaluatePayoutRelease({ appearance: appearance(), earning: share, trigger: "late_cancel", now })
    ).toMatchObject({ ok: false });
    expect(
      evaluatePayoutRelease({ appearance: cancelled, earning: { ...share, status: "paid" }, trigger: "late_cancel", now })
    ).toMatchObject({ ok: false, code: "already_paid" });
  });

  it("the late_cancel trigger never releases a normal held fee", () => {
    expect(
      evaluatePayoutRelease({ appearance: appearance(), earning: { status: "held", amountCents: 15000 }, trigger: "late_cancel", now })
    ).toMatchObject({ ok: false, code: "not_approved" });
  });
});

describe("helpers", () => {
  it("hasCompleteReport requires submittedAt", () => {
    expect(hasCompleteReport(report)).toBe(true);
    expect(hasCompleteReport({ ...report, submittedAt: undefined })).toBe(false);
  });

});

describe("rule 1: auto-release 48h after the report unless flagged", () => {
  const submitted = HEARING + 5 * HOUR;
  const reported = appearance({
    status: "completed",
    payoutStatus: "report_submitted",
    appearanceReport: { ...report, submittedAt: { toMillis: () => submitted } },
  });

  it("is blocked until exactly 48h after submission, then allowed", () => {
    const at = (now: number) =>
      evaluatePayoutRelease({ appearance: reported, earning: heldEarning, trigger: "review_window", now });
    expect(at(submitted + 48 * HOUR - 1)).toMatchObject({ ok: false, code: "review_window" });
    expect(at(submitted + 48 * HOUR)).toEqual({ ok: true });
  });

  it("firm approval and admin release remain earlier paths", () => {
    for (const trigger of ["firm_approval", "admin"] as const) {
      expect(
        evaluatePayoutRelease({ appearance: reported, earning: heldEarning, trigger, now: submitted + HOUR })
      ).toEqual({ ok: true });
    }
  });
});

describe("rule 2: firm flag window = 48h from the later of hearing or report", () => {
  it("anchors on the report when it comes after the hearing", () => {
    const submitted = HEARING + 30 * HOUR;
    const a = appearance({
      status: "completed",
      payoutStatus: "report_submitted",
      appearanceReport: { ...report, submittedAt: { toMillis: () => submitted } },
    });
    expect(firmFlagDeadline(a)).toBe(submitted + 48 * HOUR);
    expect(disputeFlagError({ appearance: a, actor: "firm", uid: "firm1", now: submitted + 48 * HOUR - 1 })).toBeNull();
    expect(disputeFlagError({ appearance: a, actor: "firm", uid: "firm1", now: submitted + 48 * HOUR })).toMatch(
      /window/
    );
  });

  it("anchors on the hearing when the report predates it (legacy data)", () => {
    const a = appearance({
      status: "completed",
      payoutStatus: "report_submitted",
      appearanceReport: { ...report, submittedAt: { toMillis: () => HEARING - 2 * HOUR } },
    });
    expect(firmFlagDeadline(a)).toBe(HEARING + 48 * HOUR);
  });

  it("stays open while no report exists, so a no-show can always be flagged", () => {
    expect(firmFlagDeadline(appearance())).toBeNull();
    expect(
      disputeFlagError({ appearance: appearance(), actor: "firm", uid: "firm1", now: HEARING + 500 * HOUR })
    ).toBeNull();
  });

  it("admins are not bound by the firm window", () => {
    const a = appearance({ status: "completed", payoutStatus: "report_submitted", appearanceReport: report });
    expect(disputeFlagError({ appearance: a, actor: "admin", uid: "admin", now: HEARING + 999 * HOUR })).toBeNull();
  });
});

describe("rule 3: overdue report reminders and escalation", () => {
  const at = (hours: number, overrides: Record<string, unknown> = {}) =>
    overdueReportActions({ appearance: appearance(overrides), now: HEARING + hours * HOUR });

  it("does nothing before 24h", () => {
    expect(at(23.9)).toBeNull();
  });

  it("sends the first reminder at 24h, once", () => {
    expect(at(24)).toEqual({
      sendFirstReminder: true,
      sendFinalReminder: false,
      escalate: false,
      skipFirstReminder: false,
    });
    expect(at(30, { reportReminder24hSentAt: { toMillis: () => 1 } })).toBeNull();
  });

  it("sends the final reminder and escalates at 72h, once", () => {
    expect(at(72, { reportReminder24hSentAt: { toMillis: () => 1 } })).toEqual({
      sendFirstReminder: false,
      sendFinalReminder: true,
      escalate: true,
      skipFirstReminder: false,
    });
    expect(
      at(80, {
        reportReminder24hSentAt: { toMillis: () => 1 },
        reportReminder72hSentAt: { toMillis: () => 1 },
        reportOverdueEscalatedAt: { toMillis: () => 1 },
      })
    ).toBeNull();
  });

  it("skips (does not send late) the 24h reminder if the 72h one is already due", () => {
    expect(at(90)).toMatchObject({ sendFirstReminder: false, skipFirstReminder: true, sendFinalReminder: true });
  });

  it("ignores reported, flagged, or already-escalated bookings", () => {
    expect(at(80, { status: "completed", appearanceReport: report })).toBeNull();
    expect(at(80, { payoutStatus: "disputed" })).toBeNull();
    expect(at(80, { payoutStatus: "admin_review" })).toBeNull();
  });
});

describe("rule 4: flagged / escalated bookings are frozen for admin decision", () => {
  for (const payoutStatus of ["disputed", "admin_review"] as const) {
    it(`${payoutStatus}: no automatic trigger releases, admin can`, () => {
      const a = appearance({ status: "completed", payoutStatus, appearanceReport: report });
      for (const trigger of ["firm_approval", "review_window", "connect_ready"] as const) {
        expect(
          evaluatePayoutRelease({ appearance: a, earning: heldEarning, trigger, now: HEARING + 999 * HOUR })
        ).toMatchObject({ ok: false, code: "disputed" });
      }
      expect(
        evaluatePayoutRelease({ appearance: a, earning: heldEarning, trigger: "admin", now: HEARING + 999 * HOUR })
      ).toEqual({ ok: true });
    });
  }
});
