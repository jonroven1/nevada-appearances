import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const posthogMock = vi.hoisted(() => ({
  identify: vi.fn(),
  register: vi.fn(),
  unregister: vi.fn(),
  reset: vi.fn(),
  get_property: vi.fn(),
}));

vi.mock("posthog-js", () => ({ default: posthogMock }));
vi.mock("@/lib/posthog", () => ({ isPosthogConfigured: () => true }));

import {
  identifyAnalyticsUser,
  isAnalyticsIdentified,
  resetAnalyticsIdentity,
} from "./analytics";

const iosCapacitor = { isNativePlatform: () => true, getPlatform: () => "ios" };

function stubWindow(capacitor?: object) {
  vi.stubGlobal("window", capacitor ? { Capacitor: capacitor } : {});
}

beforeEach(() => {
  Object.values(posthogMock).forEach((fn) => fn.mockReset());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("identifyAnalyticsUser", () => {
  const user = { uid: "uid_1", email: "a@firm.com", role: "firm", isAdmin: false };

  it("keeps web person properties unchanged", () => {
    stubWindow();
    identifyAnalyticsUser(user);
    const [, props] = posthogMock.identify.mock.calls[0];
    expect(posthogMock.identify.mock.calls[0][0]).toBe("uid_1");
    expect(props).toMatchObject({ email: "a@firm.com", role: "firm" });
    expect(props).not.toHaveProperty("used_ios_app");
  });

  it("marks the person as an app user inside the iOS shell", () => {
    stubWindow(iosCapacitor);
    identifyAnalyticsUser(user);
    const [id, props] = posthogMock.identify.mock.calls[0];
    expect(id).toBe("uid_1");
    expect(props).toMatchObject({ email: "a@firm.com", role: "firm", used_ios_app: true });
  });
});

describe("resetAnalyticsIdentity", () => {
  it("re-registers the app super properties after reset", () => {
    stubWindow(iosCapacitor);
    resetAnalyticsIdentity();
    expect(posthogMock.reset).toHaveBeenCalledOnce();
    expect(posthogMock.register).toHaveBeenLastCalledWith({
      site: "nevadaappearances.com",
      platform: "ios",
      app: "capacitor",
    });
    expect(posthogMock.reset.mock.invocationCallOrder[0]).toBeLessThan(
      posthogMock.register.mock.invocationCallOrder[0]
    );
  });

  it("re-registers the web tags after reset", () => {
    stubWindow();
    resetAnalyticsIdentity();
    expect(posthogMock.register).toHaveBeenLastCalledWith({
      site: "nevadaappearances.com",
      platform: "web",
    });
  });
});

describe("isAnalyticsIdentified", () => {
  it("reads the persisted PostHog user state", () => {
    stubWindow();
    posthogMock.get_property.mockReturnValue("identified");
    expect(isAnalyticsIdentified()).toBe(true);
    posthogMock.get_property.mockReturnValue("anonymous");
    expect(isAnalyticsIdentified()).toBe(false);
  });
});
