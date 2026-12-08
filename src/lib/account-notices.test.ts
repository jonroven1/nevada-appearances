import { describe, expect, it, vi } from "vitest";

const sendBrandedEmail = vi.fn();
vi.mock("@/lib/email", () => ({
  appUrl: () => "https://app.test",
  sendBrandedEmail: (...args: unknown[]) => sendBrandedEmail(...args),
}));

import {
  SECURITY_NOTICE_LINE,
  buildAccountDeletedNotice,
  buildCoverageUpdatedNotice,
  buildEmailChangedNotice,
  buildPasswordChangedNotice,
  buildPasswordResetRequestedNotice,
  buildPaymentMethodNotice,
  buildProfileUpdatedNotice,
  buildRoleChangedNotice,
  buildWelcomeEmail,
  deliverAccountEmail,
  formatPacificTime,
} from "@/lib/account-notices";

const at = new Date("2026-12-03T23:43:00Z");

describe("formatPacificTime", () => {
  it("formats standard time with a PT label", () => {
    expect(formatPacificTime(at)).toBe("Thursday, December 3, 2026 at 3:43 PM PT");
  });

  it("formats daylight time in Pacific, not UTC", () => {
    expect(formatPacificTime(new Date("2026-07-04T02:05:00Z"))).toBe(
      "Friday, July 3, 2026 at 7:05 PM PT"
    );
  });
});

describe("welcome emails", () => {
  it("firm welcome covers posting, payment method, and the site link", () => {
    const { subject, email } = buildWelcomeEmail({ role: "firm", firstName: "Dana" });
    expect(subject).toBe("Welcome to Nevada Appearances");
    expect(email.text).toContain("Hi Dana,");
    expect(email.text).toContain("Post your first appearance");
    expect(email.text).toContain("Add a payment method".toUpperCase());
    expect(email.text).toContain("https://app.test/requests/new");
    expect(email.html).toContain("nevadaappearances.com");
    expect(email.text).toContain("info@nevadaappearances.com");
  });

  it("attorney welcome covers approval, coverage, alerts, and 100% fee", () => {
    const { email } = buildWelcomeEmail({ role: "attorney", firstName: "Lee" });
    expect(email.text).toContain("WHAT HAPPENS NEXT");
    expect(email.text).toMatch(/State Bar of Nevada directory/);
    expect(email.text).toMatch(/county coverage/i);
    expect(email.text).toContain("HOW ALERTS WORK");
    expect(email.text).toContain("100% of the posted appearance fee");
    expect(email.text).toContain("https://app.test/profile");
  });

  it("is signed Nevada Appearances", () => {
    const { email } = buildWelcomeEmail({ role: "firm" });
    expect(email.text).toContain("Best regards,\nNevada Appearances");
    expect(email.html).toContain("Best regards,<br/>Nevada Appearances");
  });
});

describe("account-change notices", () => {
  const notices = [
    buildEmailChangedNotice({ oldEmail: "a@x.com", newEmail: "b@x.com", occurredAt: at, recipient: "old" }),
    buildPasswordChangedNotice({ occurredAt: at }),
    buildPasswordResetRequestedNotice({ occurredAt: at, attempts: 1 }),
    buildProfileUpdatedNotice({ role: "firm", occurredAt: at, changes: [{ label: "Firm name", from: "A", to: "B" }] }),
    buildCoverageUpdatedNotice({ occurredAt: at, changes: [{ label: "In-person counties added", to: "Elko" }] }),
    buildPaymentMethodNotice({ action: "added", cardLabel: "Visa ending in 4242", occurredAt: at }),
    buildRoleChangedNotice({ fromRole: "Hiring firm", toRole: "Hiring firm + platform admin", occurredAt: at }),
    buildAccountDeletedNotice({ occurredAt: at }),
  ];

  it.each(notices.map((n) => [n.subject, n]))(
    "%s includes when (PT) and the security line in HTML and text",
    (_subject, notice) => {
      const when = formatPacificTime(at);
      expect(notice.email.text).toContain(`When: ${when}`);
      expect(notice.email.text).toContain(SECURITY_NOTICE_LINE);
      expect(notice.email.html).toContain(when);
      expect(notice.email.html).toContain(
        "If this wasn&#39;t you, reply to this email or contact info@nevadaappearances.com right away."
      );
    }
  );

  it("shows old and new values for profile edits", () => {
    const { email } = buildProfileUpdatedNotice({
      role: "firm",
      occurredAt: at,
      changes: [{ label: "Firm name", from: "Old LLP", to: "New LLP" }, { label: "Bio" }],
    });
    expect(email.text).toContain("Firm name: Old LLP → New LLP");
    expect(email.text).toContain("Bio: Updated");
  });

  it("escapes user-controlled values in HTML", () => {
    const { email } = buildProfileUpdatedNotice({
      role: "firm",
      firstName: "<script>",
      occurredAt: at,
      changes: [{ label: "Firm name", from: "", to: '<img src=x onerror="x">' }],
    });
    expect(email.html).not.toContain("<script>");
    expect(email.html).not.toContain("<img src=x");
    expect(email.html).toContain("&lt;img src=x");
  });

  it("reset notice mentions aggregated attempts and carries no link", () => {
    const { email } = buildPasswordResetRequestedNotice({
      occurredAt: at,
      attempts: 4,
      windowStartedAt: new Date("2026-12-03T23:30:00Z"),
    });
    expect(email.text).toContain("Requests: 4 since Thursday, December 3, 2026 at 3:30 PM PT");
    expect(email.text).not.toMatch(/oobCode|mode=resetPassword/);
    expect(email.html).not.toMatch(/oobCode|mode=resetPassword/);
  });
});

describe("deliverAccountEmail", () => {
  const built = buildPasswordChangedNotice({ occurredAt: at });

  it("never throws when the sender throws", async () => {
    sendBrandedEmail.mockRejectedValueOnce(new Error("network down"));
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(deliverAccountEmail("a@x.com", built, "test")).resolves.toBe(false);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("returns false and logs when the provider rejects", async () => {
    sendBrandedEmail.mockResolvedValueOnce({ sent: false, error: "Resend 500" });
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(deliverAccountEmail("a@x.com", built, "test")).resolves.toBe(false);
    expect(error.mock.calls[0][0]).toContain("Resend 500");
    error.mockRestore();
  });

  it("skips missing recipients", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await expect(deliverAccountEmail("", built, "test")).resolves.toBe(false);
    expect(sendBrandedEmail).not.toHaveBeenCalledWith(expect.objectContaining({ to: "" }));
    warn.mockRestore();
  });

  it("sends subject, html and text", async () => {
    sendBrandedEmail.mockResolvedValueOnce({ sent: true });
    await expect(deliverAccountEmail("a@x.com", built, "test")).resolves.toBe(true);
    expect(sendBrandedEmail).toHaveBeenLastCalledWith({
      to: "a@x.com",
      subject: built.subject,
      email: built.email,
    });
  });
});
