import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatNumber, formatTime } from "./locale";

const WHEN = Date.UTC(2026, 11, 22, 13, 5, 9);

describe("định dạng dùng lại bộ Intl", () => {
  it.each(["vi-VN", "en-US"])("cho cùng kết quả với toLocale* (%s)", locale => {
    for (const options of [{}, { day: "2-digit", month: "2-digit" }, { hour: "2-digit", minute: "2-digit" }, { weekday: "short" }] as const) {
      expect(formatDate(WHEN, locale, options)).toBe(new Date(WHEN).toLocaleDateString(locale, options));
      expect(formatTime(WHEN, locale, options)).toBe(new Date(WHEN).toLocaleTimeString(locale, options));
      expect(formatDateTime(WHEN, locale, options)).toBe(new Date(WHEN).toLocaleString(locale, options));
    }
    expect(formatNumber(1234567.5, locale)).toBe((1234567.5).toLocaleString(locale));
  });

  it("ngày hỏng không làm vỡ trang", () => {
    expect(formatDate("không phải ngày", "vi-VN")).toBe("Invalid Date");
  });
});
