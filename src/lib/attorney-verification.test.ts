import { describe, expect, it } from "vitest";
import {
  attorneyCannotAcceptReason,
  barRecordStoragePath,
  canApproveAttorney,
  isActiveBarStatus,
  isAttorneyApproved,
  normalizeVerificationStatus,
  nvBarLookupUrl,
} from "./attorney-verification";

describe("normalizeVerificationStatus", () => {
  it("defaults to pending", () => {
    expect(normalizeVerificationStatus({})).toBe("pending");
    expect(normalizeVerificationStatus(null)).toBe("pending");
  });

  it("honors explicit status", () => {
    expect(normalizeVerificationStatus({ verificationStatus: "approved" })).toBe(
      "approved"
    );
    expect(normalizeVerificationStatus({ verificationStatus: "rejected" })).toBe(
      "rejected"
    );
  });

  it("migrates legacy verified:true only when status missing", () => {
    expect(normalizeVerificationStatus({ verified: true })).toBe("approved");
    expect(
      normalizeVerificationStatus({
        verified: true,
        verificationStatus: "pending",
      })
    ).toBe("pending");
  });
});

describe("isAttorneyApproved / gating", () => {
  it("blocks pending and rejected", () => {
    expect(isAttorneyApproved({ verificationStatus: "pending" })).toBe(false);
    expect(isAttorneyApproved({ verificationStatus: "rejected" })).toBe(false);
    expect(isAttorneyApproved({ verificationStatus: "approved" })).toBe(true);
    expect(attorneyCannotAcceptReason({ verificationStatus: "pending" })).toMatch(
      /under review/i
    );
  });
});

describe("canApproveAttorney", () => {
  it("requires PDF and Active status", () => {
    expect(
      canApproveAttorney({
        barRecordPdfPath: null,
        barStatusAtCheck: "Active",
      }).ok
    ).toBe(false);
    expect(
      canApproveAttorney({
        barRecordPdfPath: "attorney-verifications/u/x.pdf",
        barStatusAtCheck: "Inactive",
      }).ok
    ).toBe(false);
    expect(
      canApproveAttorney({
        barRecordPdfPath: "attorney-verifications/u/x.pdf",
        barStatusAtCheck: "Active",
      }).ok
    ).toBe(true);
  });
});

describe("helpers", () => {
  it("isActiveBarStatus", () => {
    expect(isActiveBarStatus("Active")).toBe(true);
    expect(isActiveBarStatus("active ")).toBe(true);
    expect(isActiveBarStatus("Inactive")).toBe(false);
  });

  it("barRecordStoragePath", () => {
    const path = barRecordStoragePath("uid1", "12345", new Date("2026-11-24T12:00:00Z"));
    expect(path).toBe("attorney-verifications/uid1/nvbar-12345-20261124.pdf");
  });

  it("nvBarLookupUrl pre-fills the State Bar of Nevada search", () => {
    expect(nvBarLookupUrl(" #12345 ")).toBe(
      "https://nvbar.org/for-the-public/find-a-lawyer/?usearch=12345"
    );
  });
});
