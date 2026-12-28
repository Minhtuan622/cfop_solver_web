import { describe, expect, it } from "vitest";
import { analyticsPath } from "@shared/telemetry";
import { campaignQuery, umamiConfig } from "./umami";

describe("Umami", () => {
  it("chỉ bật khi có đủ địa chỉ https và mã website", () => {
    expect(umamiConfig({})).toBeNull();
    expect(umamiConfig({ VITE_UMAMI_SRC: "https://u.test/script.js" })).toBeNull();
    expect(umamiConfig({ VITE_UMAMI_SRC: "http://u.test/script.js", VITE_UMAMI_WEBSITE_ID: "abc" })).toBeNull();
    expect(umamiConfig({ VITE_UMAMI_SRC: "https://u.test/script.js", VITE_UMAMI_WEBSITE_ID: "abc" })).toEqual({
      src: "https://u.test/script.js",
      websiteId: "abc",
    });
  });

  it("che mã phòng, ID WCA và tài khoản trong đường dẫn gửi đi", () => {
    expect(analyticsPath("/")).toBe("/");
    expect(analyticsPath("/timer?scramble=R")).toBe("/timer");
    expect(analyticsPath("/learn/solve")).toBe("/learn/solve");
    expect(analyticsPath("/rooms/ABC123")).toBe("/rooms/:id");
    expect(analyticsPath("/wca/persons/2009ZEMD01")).toBe("/wca/persons/:id");
    expect(analyticsPath("/wca/persons/2009ZEMD01/details")).toBe("/wca/persons/:id");
    expect(analyticsPath("/wca/compare")).toBe("/wca/compare");
    expect(analyticsPath("/competition/player/42")).toBe("/competition/player/:id");
    expect(analyticsPath("/profile/someone")).toBe("/profile/:id");
  });

  it("chỉ giữ ba nhãn utm của link mình đăng, bỏ mọi tham số khác", () => {
    expect(campaignQuery("")).toBe("");
    expect(campaignQuery("?scramble=R&token=abc&fbclid=xyz")).toBe("");
    expect(campaignQuery("?utm_source=VSC&utm_medium=group&utm_campaign=awards-2026&token=abc")).toBe(
      "?utm_source=vsc&utm_medium=group&utm_campaign=awards-2026",
    );
    expect(campaignQuery("?utm_source=a%40b.com")).toBe("");
    expect(campaignQuery(`?utm_source=${"a".repeat(41)}`)).toBe("");
  });
});
