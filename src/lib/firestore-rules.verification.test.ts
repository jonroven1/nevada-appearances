import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Lightweight security-rules regression checks (no emulator).
 * Ensures verification fields stay Admin-SDK-only in the rules source.
 */
describe("firestore.rules attorney verification", () => {
  const rules = readFileSync(
    resolve(__dirname, "../../firestore.rules"),
    "utf8"
  );

  it("forces new attorney profiles to pending + verified false", () => {
    expect(rules).toMatch(/data\.verified == false/);
    expect(rules).toMatch(/data\.verificationStatus == 'pending'/);
  });

  it("locks verification fields on client updates", () => {
    expect(rules).toMatch(/attorneyVerificationFieldsUnchanged/);
    expect(rules).toMatch(/data\.verificationStatus == resource\.data\.verificationStatus/);
    expect(rules).toMatch(/barRecordPdfPath/);
    expect(rules).toMatch(/verifiedBy/);
  });

  it("denies client access to verification_audit", () => {
    expect(rules).toMatch(/match \/verification_audit\/\{entryId\}/);
    expect(rules).toMatch(
      /match \/verification_audit\/\{entryId\}[\s\S]*?allow read, write: if false/
    );
  });
});

describe("storage.rules attorney-verifications", () => {
  const rules = readFileSync(
    resolve(__dirname, "../../storage.rules"),
    "utf8"
  );

  it("denies client writes to verification PDFs", () => {
    expect(rules).toMatch(/attorney-verifications/);
    expect(rules).toMatch(
      /match \/attorney-verifications\/\{attorneyId\}\/\{fileName\}[\s\S]*?allow read, write: if false/
    );
  });
});
