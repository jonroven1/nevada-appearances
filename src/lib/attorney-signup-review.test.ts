import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Firestore } from "firebase-admin/firestore";
import { FakeFirestore, fakeFirestoreModule } from "@/lib/__fixtures__/fake-firestore";

vi.mock("firebase-admin/firestore", () => fakeFirestoreModule());

const mocks = vi.hoisted(() => ({
  sendSms: vi.fn(async () => ({ sent: true })),
}));

vi.mock("@/lib/email", () => ({
  appUrl: () => "https://nevadaappearances.com",
}));
vi.mock("@/lib/sms", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/sms")>()),
  sendSms: mocks.sendSms,
}));

import {
  flagAttorneyForManualReview,
  signupReviewReason,
} from "@/lib/attorney-signup-review";

const UID = "atty1";
const NOW = Date.parse("2026-12-07T16:00:00Z");
let fake: FakeFirestore;
const db = () => fake as unknown as Firestore;

function seed(attorney: Record<string, unknown> = {}) {
  fake = new FakeFirestore();
  fake.now = () => NOW;
  fake.seed(`attorneys_public/${UID}`, {
    uid: UID,
    firstName: "Jane",
    lastName: "Doe",
    barNumber: "12345",
    counties: ["Clark", "Washoe"],
    verified: false,
    verificationStatus: "pending",
    ...attorney,
  });
}

const attorney = () => fake.read(`attorneys_public/${UID}`)!;
const state = () => fake.read(`attorney_signup_review/${UID}`);
const ownerTexts = () =>
  (mocks.sendSms.mock.calls as unknown as Array<[{ to: string; body: string }]>).map(
    ([input]) => input.body
  );

beforeEach(() => {
  vi.clearAllMocks();
  process.env.ADMIN_ALERT_PHONE = "7025550100";
});

describe("signupReviewReason", () => {
  it("asks for a State Bar of Nevada lookup for a well-formed number", () => {
    expect(signupReviewReason("12345")).toMatchObject({ reasonCode: "manual_review" });
  });

  it("flags malformed bar numbers", () => {
    expect(signupReviewReason("1234567")).toMatchObject({ reasonCode: "invalid_bar_number" });
    expect(signupReviewReason("")).toMatchObject({ reasonCode: "invalid_bar_number" });
  });
});

describe("flagAttorneyForManualReview", () => {
  it("queues the attorney for review, never approves, and texts the owner", async () => {
    seed();
    const result = await flagAttorneyForManualReview(db(), UID, { now: NOW });

    expect(result).toMatchObject({ flagged: true, reasonCode: "manual_review", alertSent: true });
    expect(attorney().verificationStatus).toBe("pending");
    expect(attorney().verified).toBe(false);
    expect(state()).toMatchObject({ status: "needs_review", barNumber: "12345" });
    expect(fake.list("verification_audit")).toEqual([
      expect.objectContaining({ action: "signup_review_flagged", adminUid: "signup-review" }),
    ]);
    expect(ownerTexts()).toHaveLength(1);
    expect(ownerTexts()[0]).toContain("Nevada Appearances admin: New appearance attorney signup: Jane Doe (Bar #12345)");
    expect(ownerTexts()[0]).toContain("State Bar of Nevada");
    expect(ownerTexts()[0]).toContain("https://nevadaappearances.com/admin#attorney-verification");
  });

  it("does not re-alert for the same bar number", async () => {
    seed();
    await flagAttorneyForManualReview(db(), UID, { now: NOW });
    const second = await flagAttorneyForManualReview(db(), UID, { now: NOW + 1000 });
    expect(second).toEqual({ flagged: false, skipped: "already_flagged" });
    expect(ownerTexts()).toHaveLength(1);
  });

  it("re-flags when the bar number changes", async () => {
    seed();
    await flagAttorneyForManualReview(db(), UID, { now: NOW });
    fake.applyUpdate(`attorneys_public/${UID}`, { barNumber: "54321" });
    const second = await flagAttorneyForManualReview(db(), UID, { now: NOW + 1000 });
    expect(second).toMatchObject({ flagged: true });
    expect(state()).toMatchObject({ barNumber: "54321" });
    expect(ownerTexts()).toHaveLength(2);
  });

  it("skips attorneys who are no longer pending", async () => {
    seed({ verificationStatus: "approved", verified: true });
    expect(await flagAttorneyForManualReview(db(), UID, { now: NOW })).toEqual({
      flagged: false,
      skipped: "not_pending",
    });
    expect(ownerTexts()).toHaveLength(0);
  });
});
