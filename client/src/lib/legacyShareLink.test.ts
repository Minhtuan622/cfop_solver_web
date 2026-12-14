import { describe, expect, it } from "vitest";
import { isLegacyShareSearch } from "./legacyShareLink";

describe("isLegacyShareSearch", () => {
  it("nhận liên kết chia sẻ cũ có kiểu và scramble hoặc facelets", () => {
    expect(isLegacyShareSearch("?k=cfop&s=R%20U")).toBe(true);
    expect(isLegacyShareSearch("?k=bld&f=" + "U".repeat(54))).toBe(true);
  });

  it("bỏ qua tham số của trang khác để nút Trang chủ không bị đẩy sang bộ giải", () => {
    expect(isLegacyShareSearch("")).toBe(false);
    expect(isLegacyShareSearch("?tab=rankings")).toBe(false);
    expect(isLegacyShareSearch("?event=222")).toBe(false);
    expect(isLegacyShareSearch("?k=cfop")).toBe(false);
  });
});
