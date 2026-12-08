import { describe, expect, it } from "vitest";
import { buildJobAlertPush, isValidPushToken, pushTokenDocId } from "./push";

describe("push helpers", () => {
  it("validates FCM-shaped tokens", () => {
    expect(isValidPushToken("fA1b2C3d4E5:APA91bH-abc_def.ghi")).toBe(true);
    expect(isValidPushToken("short")).toBe(false);
    expect(isValidPushToken("has spaces in it but is long enough")).toBe(false);
    expect(isValidPushToken(42)).toBe(false);
  });

  it("derives a stable, path-safe doc id", () => {
    const id = pushTokenDocId("fA1b2C3d4E5:APA91bH-abc_def.ghi");
    expect(id).toMatch(/^[a-f0-9]{64}$/);
    expect(pushTokenDocId("fA1b2C3d4E5:APA91bH-abc_def.ghi")).toBe(id);
  });

  it("builds a job alert that deep-links to the request", () => {
    const push = buildJobAlertPush({
      county: "Clark",
      hearingType: "Status Conference",
      hearingDate: new Date("2026-12-15T17:00:00Z"),
      budgetCents: 15000,
      requestId: "req123",
      isRemote: true,
    });
    expect(push.title).toBe("New job in Clark (remote)");
    expect(push.body).toContain("Status Conference");
    expect(push.body).toContain("$150");
    expect(push.path).toBe("/requests/req123");
  });
});
