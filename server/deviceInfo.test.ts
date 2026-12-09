import { describe, expect, it } from "vitest";
import { maskIpAddress, parseDeviceInfo } from "../shared/deviceInfo";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const PIXEL = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36";
const ANDROID_TABLET = "Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const IPAD = "Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const WINDOWS_EDGE = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 Edg/124.0";
const MAC_FIREFOX = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:125.0) Gecko/20100101 Firefox/125.0";

describe("parseDeviceInfo", () => {
  it.each([
    [IPHONE, "phone", "iOS", "Safari"],
    [PIXEL, "phone", "Android", "Chrome"],
    [ANDROID_TABLET, "tablet", "Android", "Chrome"],
    [IPAD, "tablet", "iOS", "Safari"],
    [WINDOWS_EDGE, "desktop", "Windows", "Edge"],
    [MAC_FIREFOX, "desktop", "macOS", "Firefox"],
  ])("classifies %#", (ua, deviceType, os, browser) => {
    expect(parseDeviceInfo(ua)).toEqual({ deviceType, clientKind: "web", os, browser });
  });

  it("marks the native app and drops the embedded browser name", () => {
    expect(parseDeviceInfo(PIXEL, true)).toMatchObject({ clientKind: "app", deviceType: "phone", browser: "" });
  });

  it("falls back to desktop for a missing user agent", () => {
    expect(parseDeviceInfo(undefined)).toEqual({ deviceType: "desktop", clientKind: "web", os: "", browser: "" });
  });
});

describe("maskIpAddress", () => {
  it("hides the host part", () => {
    expect(maskIpAddress("203.0.113.42")).toBe("203.0.113.x");
    expect(maskIpAddress("::ffff:203.0.113.42")).toBe("203.0.113.x");
    expect(maskIpAddress("2001:db8:abcd:12::1")).toBe("2001:db8:abcd::x");
    expect(maskIpAddress(undefined)).toBe("");
    expect(maskIpAddress("garbage")).toBe("");
  });
});
