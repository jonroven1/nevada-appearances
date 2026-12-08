import { describe, expect, it } from "vitest";
import {
  REFERRAL_COOKIE,
  buildReferralUrl,
  isValidReferrerId,
  readReferrerFromCookie,
} from "./referral";

const UID = "aB3dE5fG7hJ9kL1mN3pQ5rS7tU9v"; // 28 chars, like Firebase

describe("isValidReferrerId", () => {
  it("accepts Firebase-style uids", () => {
    expect(isValidReferrerId(UID)).toBe(true);
  });
  it("rejects junk, injection and wrong types", () => {
    expect(isValidReferrerId("")).toBe(false);
    expect(isValidReferrerId("short")).toBe(false);
    expect(isValidReferrerId(`${UID}<script>`)).toBe(false);
    expect(isValidReferrerId("a".repeat(41))).toBe(false);
    expect(isValidReferrerId(null)).toBe(false);
    expect(isValidReferrerId(123)).toBe(false);
  });
});

describe("readReferrerFromCookie", () => {
  it("finds the referral cookie among others", () => {
    expect(readReferrerFromCookie(`a=1; ${REFERRAL_COOKIE}=${UID}; b=2`)).toBe(UID);
  });
  it("ignores missing or invalid values", () => {
    expect(readReferrerFromCookie("a=1")).toBeNull();
    expect(readReferrerFromCookie(`${REFERRAL_COOKIE}=bad`)).toBeNull();
  });
});

describe("buildReferralUrl", () => {
  it("adds ref and keeps existing query params", () => {
    const url = new URL(
      buildReferralUrl(UID, "/signup?role=firm", "https://nevadaappearances.com")
    );
    expect(url.pathname).toBe("/signup");
    expect(url.searchParams.get("role")).toBe("firm");
    expect(url.searchParams.get("ref")).toBe(UID);
  });
  it("replaces an existing ref", () => {
    const url = new URL(
      buildReferralUrl(UID, `/courtroom-directory?ref=${"x".repeat(28)}`, "https://example.com")
    );
    expect(url.searchParams.getAll("ref")).toEqual([UID]);
  });
});
