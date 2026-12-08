import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sms = vi.hoisted(() => ({
  sendSms: vi.fn(
    async (input: { to: string; body: string; optOutFooter?: boolean }) => ({
      sent: Boolean(input.to),
    })
  ),
}));
vi.mock("@/lib/sms", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/sms")>()),
  sendSms: sms.sendSms,
}));

import {
  adminAlertPhones,
  buildAdminAttorneyAlertBody,
  sendAdminAttorneyAlert,
} from "@/lib/admin-alerts";

const base = {
  name: "Jane Doe",
  barNumber: "12345",
  counties: ["Clark", "Washoe"],
  reason: "Look up Bar #12345 in the State Bar of Nevada directory.",
};

describe("admin attorney alerts", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_APP_URL = "https://nevadaappearances.com";
    sms.sendSms.mockClear();
  });
  afterEach(() => {
    delete process.env.ADMIN_ALERT_PHONE;
  });

  it("builds a signup alert with name, counties, bar #, reason, and admin link", () => {
    const body = buildAdminAttorneyAlertBody(base);
    expect(body).toContain("Nevada Appearances admin: New appearance attorney signup: Jane Doe (Bar #12345)");
    expect(body).toContain("Counties: Clark, Washoe.");
    expect(body).toContain("NEEDS REVIEW: Look up Bar #12345 in the State Bar of Nevada directory.");
    expect(body).toContain("https://nevadaappearances.com/admin#attorney-verification");
  });

  it("summarizes long county lists", () => {
    const body = buildAdminAttorneyAlertBody({
      ...base,
      counties: ["A", "B", "C", "D", "E", "F"],
    });
    expect(body).toContain("Counties: A, B, C, D +2 more.");
  });

  it("skips gracefully when ADMIN_ALERT_PHONE is unset", async () => {
    const result = await sendAdminAttorneyAlert(base);
    expect(result).toEqual({ sent: false, skipped: "ADMIN_ALERT_PHONE not set" });
    expect(sms.sendSms).not.toHaveBeenCalled();
  });

  it("texts every configured number without the consumer STOP footer", async () => {
    process.env.ADMIN_ALERT_PHONE = "(702) 555-0100, +1 775 555 0199, bogus";
    expect(adminAlertPhones()).toEqual(["+17025550100", "+17755550199"]);
    const result = await sendAdminAttorneyAlert(base);
    expect(result.sent).toBe(true);
    expect(sms.sendSms).toHaveBeenCalledTimes(2);
    expect(sms.sendSms.mock.calls[0][0]).toMatchObject({
      to: "+17025550100",
      optOutFooter: false,
    });
  });
});
