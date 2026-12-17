import { describe, expect, it } from "vitest";
import { initialLanguage } from "./LanguageContext";

describe("initialLanguage", () => {
  it("giữ lựa chọn người dùng đã lưu", () => {
    expect(initialLanguage("en", "vi-VN", false)).toBe("en");
    expect(initialLanguage("vi", "en-US", false)).toBe("vi");
  });

  it("chưa chọn thì theo ngôn ngữ trình duyệt, mặc định tiếng Anh", () => {
    expect(initialLanguage(null, "vi-VN", false)).toBe("vi");
    expect(initialLanguage(null, "vi", false)).toBe("vi");
    expect(initialLanguage(null, "en-GB", false)).toBe("en");
    expect(initialLanguage(null, "fr", false)).toBe("en");
    expect(initialLanguage(null, "", false)).toBe("en");
  });

  it("bộ test luôn bắt đầu bằng tiếng Việt", () => {
    expect(initialLanguage(null, "en-US", true)).toBe("vi");
  });
});
