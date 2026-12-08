import { describe, expect, it } from "vitest";
import {
  NATIVE_AUTH_PLUGIN,
  chooseGoogleSignInStrategy,
  isNativeAuthPluginAvailable,
  isPluginUnimplementedError,
  type CapacitorLike,
} from "./native-auth";

function cap(native: boolean, plugins: string[] = []): CapacitorLike {
  return {
    isNativePlatform: () => native,
    isPluginAvailable: (name) => plugins.includes(name),
  };
}

describe("chooseGoogleSignInStrategy", () => {
  it("uses the web flow in a browser", () => {
    expect(chooseGoogleSignInStrategy(cap(false, [NATIVE_AUTH_PLUGIN]))).toBe("web");
  });

  it("uses the native SDK when the app build registered the plugin", () => {
    expect(chooseGoogleSignInStrategy(cap(true, [NATIVE_AUTH_PLUGIN]))).toBe("native");
  });

  it("reports unavailable on app builds without the plugin", () => {
    expect(chooseGoogleSignInStrategy(cap(true, ["FirebaseMessaging"]))).toBe(
      "native-unavailable"
    );
  });

  it("treats a throwing Capacitor global as web", () => {
    const broken: CapacitorLike = {
      isNativePlatform: () => {
        throw new Error("no bridge");
      },
      isPluginAvailable: () => true,
    };
    expect(chooseGoogleSignInStrategy(broken)).toBe("web");
  });
});

describe("isNativeAuthPluginAvailable", () => {
  it("returns false when the check throws", () => {
    const broken: CapacitorLike = {
      isNativePlatform: () => true,
      isPluginAvailable: () => {
        throw new Error("boom");
      },
    };
    expect(isNativeAuthPluginAvailable(broken)).toBe(false);
  });
});

describe("isPluginUnimplementedError", () => {
  it("matches Capacitor's UNIMPLEMENTED exception", () => {
    expect(
      isPluginUnimplementedError({
        code: "UNIMPLEMENTED",
        message: '"FirebaseAuthentication" plugin is not implemented on ios',
      })
    ).toBe(true);
  });

  it("matches the message without a code", () => {
    expect(
      isPluginUnimplementedError(
        new Error('"FirebaseAuthentication" plugin is not implemented on ios')
      )
    ).toBe(true);
  });

  it("ignores ordinary auth errors", () => {
    expect(isPluginUnimplementedError({ code: "auth/wrong-password" })).toBe(false);
    expect(isPluginUnimplementedError(new Error("The user canceled the sign-in flow."))).toBe(
      false
    );
    expect(isPluginUnimplementedError(null)).toBe(false);
  });
});
