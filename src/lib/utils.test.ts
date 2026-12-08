process.env.TZ = "UTC";

import { afterEach, describe, expect, it, vi } from "vitest";
import { formatDate, parsePacificDateTimeLocal } from "@/lib/utils";
import { sendApprovalOpenJobsEmail, sendJobAlertEmail } from "@/lib/email";

describe("formatDate (server in UTC)", () => {
  it("runs with a UTC process time zone", () => {
    expect(new Date("2026-12-09T16:30:00Z").getTimezoneOffset()).toBe(0);
  });

  it("formats a winter hearing in Pacific Standard Time", () => {
    expect(formatDate(new Date("2026-12-09T16:30:00Z"))).toBe(
      "Wed, Dec 9, 2026, 8:30 AM PT"
    );
  });

  it("formats a summer hearing in Pacific Daylight Time", () => {
    expect(formatDate(new Date("2026-07-15T15:30:00Z"))).toBe(
      "Wed, Jul 15, 2026, 8:30 AM PT"
    );
  });

  it("keeps the Pacific calendar day when UTC has rolled over", () => {
    expect(formatDate(new Date("2026-12-10T06:00:00Z"))).toBe(
      "Wed, Dec 9, 2026, 10:00 PM PT"
    );
  });
});

describe("parsePacificDateTimeLocal (datetime-local input as Pacific)", () => {
  it("reads winter (PST, UTC-8) wall time", () => {
    expect(parsePacificDateTimeLocal("2026-12-09T08:30")?.toISOString()).toBe(
      "2026-12-09T16:30:00.000Z"
    );
  });

  it("reads summer (PDT, UTC-7) wall time", () => {
    expect(parsePacificDateTimeLocal("2027-07-01T09:00")?.toISOString()).toBe(
      "2027-07-01T16:00:00.000Z"
    );
  });

  it("handles days a DST switch happens", () => {
    expect(parsePacificDateTimeLocal("2027-03-14T10:00")?.toISOString()).toBe(
      "2027-03-14T17:00:00.000Z"
    );
    expect(parsePacificDateTimeLocal("2027-11-07T10:00")?.toISOString()).toBe(
      "2027-11-07T18:00:00.000Z"
    );
  });

  it("round-trips through formatDate", () => {
    const date = parsePacificDateTimeLocal("2026-12-09T08:30")!;
    expect(formatDate(date)).toBe("Wed, Dec 9, 2026, 8:30 AM PT");
  });

  it("rejects malformed input", () => {
    expect(parsePacificDateTimeLocal("")).toBeNull();
    expect(parsePacificDateTimeLocal("12/09/2026 8:30")).toBeNull();
  });
});

describe("request alerts show hearing times in Pacific (server in UTC)", () => {
  const hearingDate = new Date("2026-12-09T16:30:00Z");

  function captureResend() {
    process.env.RESEND_API_KEY = "test-key";
    process.env.EMAIL_FROM = "Test <test@example.com>";
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: "e1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    return () => {
      const call = fetchMock.mock.calls[0] as unknown as [string, { body: string }];
      return JSON.parse(call[1].body).html as string;
    };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
  });

  it("approval open-jobs email", async () => {
    const html = captureResend();
    await sendApprovalOpenJobsEmail({
      to: "atty@example.com",
      firstName: "Jane",
      jobs: [
        {
          requestId: "req1",
          county: "Washoe",
          court: "Sparks Justice Court",
          hearingType: "Workers' comp Appeals Officer hearing",
          hearingDate,
          budgetCents: 17500,
          isRemote: false,
        },
      ],
    });
    expect(html()).toContain("Wed, Dec 9, 2026, 8:30 AM PT");
    expect(html()).not.toContain("4:30 PM");
  });

  it("new-request job alert email", async () => {
    const html = captureResend();
    await sendJobAlertEmail({
      to: "atty@example.com",
      attorneyFirstName: "Jane",
      county: "Washoe",
      court: "Sparks Justice Court",
      hearingType: "Workers' comp Appeals Officer hearing",
      hearingDate,
      budgetCents: 17500,
      requestId: "req1",
      isRemote: false,
    });
    expect(html()).toContain("8:30 AM PT");
  });

  it("new-request job alert SMS", async () => {
    process.env.TWILIO_ACCOUNT_SID = "AC_test";
    process.env.TWILIO_AUTH_TOKEN = "token";
    process.env.TWILIO_FROM_NUMBER = "+15555550100";
    const create = vi.fn(async () => ({ sid: "SM1" }));
    vi.doMock("twilio", () => ({ default: () => ({ messages: { create } }) }));
    vi.resetModules();
    const { sendJobAlertSms: send } = await import("@/lib/sms");
    await send({
      to: "5555550123",
      county: "Washoe",
      hearingType: "Workers' comp Appeals Officer hearing",
      hearingDate,
      budgetCents: 17500,
      requestId: "req1",
    });
    const body = (create.mock.calls[0] as unknown as [{ body: string }])[0].body;
    expect(body).toContain("Wed, Dec 9, 2026, 8:30 AM PT");
    vi.doUnmock("twilio");
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_FROM_NUMBER;
  });
});
