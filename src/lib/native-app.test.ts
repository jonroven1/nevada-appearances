import { describe, expect, it } from "vitest";
import {
  NATIVE_APP_CLASS,
  NATIVE_APP_CLASS_SCRIPT,
  NATIVE_VIEWPORT_CONTENT,
  applyNativeAppClass,
  isNativeCapacitorGlobal,
  lockNativeViewport,
} from "./native-app";

function fakeRoot() {
  const classes = new Set<string>();
  return { classes, classList: { add: (t: string) => void classes.add(t) } };
}

describe("isNativeCapacitorGlobal", () => {
  it("is false in a plain browser", () => {
    expect(isNativeCapacitorGlobal(undefined)).toBe(false);
    expect(isNativeCapacitorGlobal({ isNativePlatform: () => false })).toBe(false);
  });

  it("is true in the iOS shell", () => {
    expect(isNativeCapacitorGlobal({ isNativePlatform: () => true })).toBe(true);
    expect(isNativeCapacitorGlobal({ getPlatform: () => "ios" })).toBe(true);
  });

  it("treats a throwing bridge as web", () => {
    expect(
      isNativeCapacitorGlobal({
        isNativePlatform: () => {
          throw new Error("bridge not ready");
        },
      })
    ).toBe(false);
  });
});

describe("applyNativeAppClass", () => {
  it("adds the class only inside the app", () => {
    const web = fakeRoot();
    expect(applyNativeAppClass({}, web)).toBe(false);
    expect(web.classes.size).toBe(0);

    const app = fakeRoot();
    expect(applyNativeAppClass({ Capacitor: { isNativePlatform: () => true } }, app)).toBe(
      true
    );
    expect(app.classes.has(NATIVE_APP_CLASS)).toBe(true);
  });
});

const WEB_VIEWPORT = "width=device-width, initial-scale=1, viewport-fit=cover";

function fakeDocument(withMeta = true) {
  const root = fakeRoot();
  const attrs: Record<string, string> = { content: WEB_VIEWPORT };
  const meta = {
    getAttribute: (n: string) => attrs[n] ?? null,
    setAttribute: (n: string, v: string) => void (attrs[n] = v),
  };
  return {
    root,
    attrs,
    doc: {
      documentElement: root,
      querySelector: (sel: string) =>
        withMeta && sel === 'meta[name="viewport"]' ? meta : null,
    },
  };
}

describe("lockNativeViewport", () => {
  it("pins the app viewport to scale 1", () => {
    const { doc, attrs } = fakeDocument();
    lockNativeViewport(doc);
    expect(attrs.content).toBe(NATIVE_VIEWPORT_CONTENT);
    expect(NATIVE_VIEWPORT_CONTENT).toContain("minimum-scale=1");
    expect(NATIVE_VIEWPORT_CONTENT).toContain("maximum-scale=1");
    expect(NATIVE_VIEWPORT_CONTENT).toContain("viewport-fit=cover");
  });

  it("tolerates a page without a viewport tag", () => {
    expect(() => lockNativeViewport(fakeDocument(false).doc)).not.toThrow();
    expect(() => lockNativeViewport(undefined)).not.toThrow();
  });
});

describe("NATIVE_APP_CLASS_SCRIPT", () => {
  function run(capacitor: unknown, withMeta = true) {
    const { doc, root, attrs } = fakeDocument(withMeta);
    const fn = new Function("window", "document", NATIVE_APP_CLASS_SCRIPT);
    fn({ Capacitor: capacitor }, doc);
    return { classes: root.classes, viewport: attrs.content };
  }

  it("marks <html> and locks zoom in the native shell before React loads", () => {
    for (const cap of [{ isNativePlatform: () => true }, { getPlatform: () => "ios" }]) {
      const { classes, viewport } = run(cap);
      expect(classes.has(NATIVE_APP_CLASS)).toBe(true);
      expect(viewport).toBe(NATIVE_VIEWPORT_CONTENT);
    }
    expect(run({ isNativePlatform: () => true }, false).classes.has(NATIVE_APP_CLASS)).toBe(
      true
    );
  });

  it("does nothing on the website", () => {
    for (const cap of [undefined, { isNativePlatform: () => false }, { getPlatform: () => "web" }]) {
      const { classes, viewport } = run(cap);
      expect(classes.size).toBe(0);
      expect(viewport).toBe(WEB_VIEWPORT);
    }
  });
});
