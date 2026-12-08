import { afterEach, describe, expect, it, vi } from "vitest";
import {
  APP_LIFECYCLE_EVENTS,
  APP_OPENED_SESSION_KEY,
  getAppPersonProperties,
  getBaseSuperProperties,
  getPlatformSuperProperties,
  installAppLifecycleTracking,
  loadNativeAppInfo,
  registerBaseSuperProperties,
  setCachedNativeAppInfo,
  type AnalyticsClient,
} from "./app-analytics";

const ios = {
  isNativePlatform: () => true,
  getPlatform: () => "ios",
  isPluginAvailable: (name: string) => name === "App",
};
const web = { isNativePlatform: () => false, getPlatform: () => "web" };

function fakeClient() {
  const registered: Record<string, unknown>[] = [];
  const captured: { event: string; properties?: unknown; options?: unknown }[] = [];
  const client: AnalyticsClient = {
    register: (properties) => void registered.push(properties),
    capture: (event, properties, options) => void captured.push({ event, properties, options }),
  };
  return { client, registered, captured };
}

function fakeTarget() {
  const listeners = new Map<string, () => void>();
  return {
    listeners,
    addEventListener: (type: string, listener: () => void) => void listeners.set(type, listener),
  };
}

function fakeSession(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    store,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
}

afterEach(() => setCachedNativeAppInfo(null));

describe("getPlatformSuperProperties", () => {
  it("tags the website as web", () => {
    expect(getPlatformSuperProperties(undefined)).toEqual({ platform: "web" });
    expect(getPlatformSuperProperties(web)).toEqual({ platform: "web" });
  });

  it("tags the iOS shell", () => {
    expect(getPlatformSuperProperties(ios)).toEqual({ platform: "ios", app: "capacitor" });
  });

  it("defaults to ios when getPlatform is missing or throws", () => {
    expect(getPlatformSuperProperties({ isNativePlatform: () => true })).toEqual({
      platform: "ios",
      app: "capacitor",
    });
    expect(
      getPlatformSuperProperties({
        isNativePlatform: () => true,
        getPlatform: () => {
          throw new Error("bridge");
        },
      })
    ).toEqual({ platform: "ios", app: "capacitor" });
  });
});

describe("getBaseSuperProperties", () => {
  it("keeps the site tag on web without app fields", () => {
    expect(getBaseSuperProperties(web, { version: "1.0", build: "7" })).toEqual({
      site: "nevadaappearances.com",
      platform: "web",
    });
  });

  it("adds the native version and build in the app", () => {
    expect(getBaseSuperProperties(ios, { version: "1.2", build: "42" })).toEqual({
      site: "nevadaappearances.com",
      platform: "ios",
      app: "capacitor",
      app_version: "1.2",
      app_build: "42",
    });
  });

  it("uses the cached app info by default", () => {
    setCachedNativeAppInfo({ version: "2.0", build: "" });
    const { client, registered } = fakeClient();
    registerBaseSuperProperties(client, ios);
    expect(registered[0]).toMatchObject({ platform: "ios", app_version: "2.0" });
    expect(registered[0]).not.toHaveProperty("app_build");
  });
});

describe("getAppPersonProperties", () => {
  it("adds nothing on the web", () => {
    expect(getAppPersonProperties(web)).toEqual({});
  });

  it("marks app users, with version when known", () => {
    expect(getAppPersonProperties(ios, null)).toEqual({ used_ios_app: true });
    expect(getAppPersonProperties(ios, { version: "1.2", build: "42" })).toEqual({
      used_ios_app: true,
      last_ios_app_version: "1.2",
    });
  });
});

describe("loadNativeAppInfo", () => {
  it("skips the web and builds without the App plugin", async () => {
    const getInfo = vi.fn();
    expect(await loadNativeAppInfo(web, getInfo)).toBeNull();
    expect(
      await loadNativeAppInfo({ ...ios, isPluginAvailable: () => false }, getInfo)
    ).toBeNull();
    expect(getInfo).not.toHaveBeenCalled();
  });

  it("reads version and build from the plugin", async () => {
    const info = await loadNativeAppInfo(ios, async () => ({ version: "1.2", build: "42" }));
    expect(info).toEqual({ version: "1.2", build: "42" });
  });

  it("returns null when the plugin call fails", async () => {
    const info = await loadNativeAppInfo(ios, async () => {
      throw new Error("UNIMPLEMENTED");
    });
    expect(info).toBeNull();
  });
});

describe("installAppLifecycleTracking", () => {
  it("captures app_opened once per web view session", () => {
    const session = fakeSession();
    const first = fakeClient();
    installAppLifecycleTracking(first.client, fakeTarget(), session);
    expect(first.captured.map((c) => c.event)).toEqual([APP_LIFECYCLE_EVENTS.opened]);
    expect(session.store.get(APP_OPENED_SESSION_KEY)).toBe("1");

    const reload = fakeClient();
    installAppLifecycleTracking(reload.client, fakeTarget(), session);
    expect(reload.captured).toEqual([]);
  });

  it("maps Capacitor resume/pause to foreground/background events", () => {
    const { client, captured } = fakeClient();
    const target = fakeTarget();
    installAppLifecycleTracking(client, target, fakeSession({ [APP_OPENED_SESSION_KEY]: "1" }));

    target.listeners.get("pause")?.();
    target.listeners.get("resume")?.();

    expect(captured).toEqual([
      {
        event: APP_LIFECYCLE_EVENTS.backgrounded,
        properties: undefined,
        options: { send_instantly: true, transport: "sendBeacon" },
      },
      { event: APP_LIFECYCLE_EVENTS.foregrounded, properties: undefined, options: undefined },
    ]);
  });

  it("still tracks when sessionStorage is unavailable", () => {
    const { client, captured } = fakeClient();
    installAppLifecycleTracking(client, fakeTarget(), {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
    });
    expect(captured.map((c) => c.event)).toEqual([APP_LIFECYCLE_EVENTS.opened]);
  });
});
