import { describe, expect, it } from "vitest";
import { isInAppBrowser } from "./inAppBrowser";

describe("isInAppBrowser", () => {
  it("nhận ra trình duyệt trong Facebook, Messenger, Instagram, Zalo", () => {
    for (const ua of [
      "Mozilla/5.0 (Linux; Android 12; wv) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/440.0]",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 [FBAN/FBIOS;FBDV/iPhone14]",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 Instagram 300.0",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 Zalo iOS/1234",
    ])
      expect(isInAppBrowser(ua), ua).toBe(true);
  });

  it("để yên trình duyệt thường", () => {
    for (const ua of [
      "Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
    ])
      expect(isInAppBrowser(ua), ua).toBe(false);
  });
});
