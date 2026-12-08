import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  checkAppBinary,
  checkCapacitorConfig,
  checkGoogleSignInPlists,
  checkPackageSwift,
  plistUrlSchemes,
} from "./ios-native-auth-checks.mjs";

const root = path.resolve(__dirname, "..");
const infoPlist = readFileSync(path.join(root, "ios/App/App/Info.plist"), "utf8");
const packageSwift = readFileSync(path.join(root, "ios/App/CapApp-SPM/Package.swift"), "utf8");

const CLIENT_ID = "REPLACE-WITH-NEVADA-REVERSED-CLIENT-ID.apps.googleusercontent.com";
const REVERSED = "com.googleusercontent.apps.REPLACE-WITH-NEVADA-REVERSED-CLIENT-ID";

function serviceInfo({ bundleId = "com.nevadaappearances.app", clientId = CLIENT_ID, reversed = REVERSED } = {}) {
  const entries = [
    ["BUNDLE_ID", bundleId],
    ["CLIENT_ID", clientId],
    ["REVERSED_CLIENT_ID", reversed],
  ].filter(([, value]) => value);
  return `<plist><dict>${entries
    .map(([key, value]) => `<key>${key}</key>\n<string>${value}</string>`)
    .join("\n")}</dict></plist>`;
}

describe("checkCapacitorConfig", () => {
  it("accepts a synced config that registers the auth plugin", () => {
    const json = JSON.stringify({
      plugins: { FirebaseAuthentication: { providers: ["google.com"] } },
      packageClassList: ["FirebaseAuthenticationPlugin", "FirebaseMessagingPlugin"],
    });
    expect(checkCapacitorConfig(json)).toEqual([]);
  });

  it("flags a build where cap sync did not register the plugin", () => {
    const json = JSON.stringify({
      plugins: { FirebaseAuthentication: { providers: ["google.com"] } },
      packageClassList: ["FirebaseMessagingPlugin"],
    });
    expect(checkCapacitorConfig(json)[0]).toMatch(/missing FirebaseAuthenticationPlugin/);
  });
});

describe("checkPackageSwift", () => {
  it("accepts the committed CapApp-SPM package", () => {
    expect(checkPackageSwift(packageSwift)).toEqual([]);
  });

  it("flags a package without the auth plugin", () => {
    const stripped = packageSwift
      .split("\n")
      .filter((line) => !line.includes("CapacitorFirebaseAuthentication"))
      .join("\n");
    expect(checkPackageSwift(stripped)).toHaveLength(1);
  });

  it("flags a package without the Google trait", () => {
    expect(checkPackageSwift(packageSwift.replace(/, traits: \["Google"\]/, ""))).toHaveLength(1);
  });
});

describe("checkGoogleSignInPlists", () => {
  it("reads the URL scheme from the committed Info.plist", () => {
    expect(plistUrlSchemes(infoPlist)).toContain(REVERSED);
  });

  it("accepts a GoogleService-Info.plist that matches Info.plist", () => {
    expect(checkGoogleSignInPlists(serviceInfo(), infoPlist)).toEqual([]);
  });

  it("flags a plist downloaded before Google sign-in was enabled", () => {
    const errors = checkGoogleSignInPlists(serviceInfo({ clientId: null, reversed: null }), infoPlist);
    expect(errors[0]).toMatch(/no CLIENT_ID/);
  });

  it("flags a plist from a different OAuth client or app", () => {
    const errors = checkGoogleSignInPlists(
      serviceInfo({
        bundleId: "com.example.other",
        clientId: "999-abc.apps.googleusercontent.com",
        reversed: "com.googleusercontent.apps.999-abc",
      }),
      infoPlist
    );
    expect(errors).toHaveLength(3);
  });
});

describe("checkAppBinary", () => {
  it("finds the plugin class name in the binary", () => {
    expect(checkAppBinary(Buffer.from("\0FirebaseAuthenticationPlugin\0"))).toEqual([]);
    expect(checkAppBinary(Buffer.from("\0FirebaseMessagingPlugin\0"))).toHaveLength(1);
  });
});
