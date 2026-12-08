import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildNewAttorneyPublicProfile,
  DEFAULT_ATTORNEY_APPEARANCE_FEE_CENTS,
  DEFAULT_ATTORNEY_PRACTICE_AREA,
  isValidAppearanceFeeCents,
  MAX_ATTORNEY_APPEARANCE_FEE_CENTS,
  MIN_ATTORNEY_APPEARANCE_FEE_CENTS,
} from "@/lib/attorney-public";
import { PRACTICE_AREAS } from "@/lib/constants";

const rules = readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8");

function createRuleBody(): string {
  const m = rules.match(/function isValidAttorneyPublic\(data\) \{([\s\S]*?)\n    \}/);
  if (!m) throw new Error("isValidAttorneyPublic not found in firestore.rules");
  return m[1];
}

function allowedCreateFields(): string[] {
  const m = createRuleBody().match(/hasOnlyAllowedFields\(\[([\s\S]*?)\]\)/);
  if (!m) throw new Error("allowed field list not found");
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

const updatedAt = { __sentinel: "serverTimestamp" };

const shortSignup = {
  uid: "uid1",
  firstName: "Ada",
  lastName: "Lovelace",
  barNumber: "123456",
  counties: ["Clark"],
  courts: [],
  updatedAt,
};

describe("buildNewAttorneyPublicProfile", () => {
  it("fills rule-required fields when the short signup skips them", () => {
    const profile = buildNewAttorneyPublicProfile(shortSignup);
    expect(profile).toEqual({
      uid: "uid1",
      firstName: "Ada",
      lastName: "Lovelace",
      barNumber: "123456",
      counties: ["Clark"],
      remoteCounties: ["Clark"],
      practiceAreas: [DEFAULT_ATTORNEY_PRACTICE_AREA],
      courts: [],
      appearanceFee: DEFAULT_ATTORNEY_APPEARANCE_FEE_CENTS,
      rating: 0,
      ratingCount: 0,
      completedAppearances: 0,
      verified: false,
      verificationStatus: "pending",
      updatedAt,
    });
  });

  it("only writes fields the create rule allows", () => {
    const allowed = allowedCreateFields();
    const profile = buildNewAttorneyPublicProfile({
      ...shortSignup,
      website: "https://example.com",
      bio: "Bio",
    });
    for (const key of Object.keys(profile)) {
      expect(allowed).toContain(key);
    }
  });

  it("satisfies the list-size and fee bounds in the create rule", () => {
    const body = createRuleBody();
    expect(body).toMatch(/data\.practiceAreas\.size\(\) > 0/);
    expect(body).toMatch(/data\.practiceAreas\.size\(\) <= 10/);
    expect(body).toMatch(/data\.courts\.size\(\) <= 20/);
    expect(body).toContain(`data.appearanceFee >= ${MIN_ATTORNEY_APPEARANCE_FEE_CENTS}`);
    expect(body).toContain(`data.appearanceFee <= ${MAX_ATTORNEY_APPEARANCE_FEE_CENTS}`);

    const profile = buildNewAttorneyPublicProfile({
      ...shortSignup,
      practiceAreas: Array.from({ length: 15 }, (_, i) => `Area ${i}`),
      courts: Array.from({ length: 25 }, (_, i) => `Court ${i}`),
      appearanceFeeCents: 10,
    });
    expect((profile.practiceAreas as string[]).length).toBe(10);
    expect((profile.courts as string[]).length).toBe(20);
    expect(profile.appearanceFee).toBe(DEFAULT_ATTORNEY_APPEARANCE_FEE_CENTS);
  });

  it("uses a practice area from the Profile picker as the default", () => {
    expect(PRACTICE_AREAS).toContain(DEFAULT_ATTORNEY_PRACTICE_AREA);
  });

  it("keeps explicit Profile values", () => {
    const profile = buildNewAttorneyPublicProfile({
      ...shortSignup,
      remoteCounties: [],
      practiceAreas: ["Family Law", " "],
      courts: [" Regional Justice Center ", ""],
      appearanceFeeCents: 25000,
      bio: "  Experienced  ",
    });
    expect(profile.remoteCounties).toEqual([]);
    expect(profile.practiceAreas).toEqual(["Family Law"]);
    expect(profile.courts).toEqual(["Regional Justice Center"]);
    expect(profile.appearanceFee).toBe(25000);
    expect(profile.bio).toBe("Experienced");
    expect(profile).not.toHaveProperty("website");
  });
});

describe("isValidAppearanceFeeCents", () => {
  it("matches the rule bounds", () => {
    expect(isValidAppearanceFeeCents(5000)).toBe(true);
    expect(isValidAppearanceFeeCents(500000)).toBe(true);
    expect(isValidAppearanceFeeCents(4999)).toBe(false);
    expect(isValidAppearanceFeeCents(500001)).toBe(false);
    expect(isValidAppearanceFeeCents(Number.NaN)).toBe(false);
  });
});
