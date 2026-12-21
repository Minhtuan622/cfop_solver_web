import { describe, expect, it } from "vitest";
import { practiceCalendar } from "./practiceCalendar";

const at = (year: number, month: number, day: number, hour = 12) => new Date(year, month - 1, day, hour).getTime();

describe("lịch luyện tập", () => {
  it("chia đủ số tuần, mỗi tuần 7 ngày bắt đầu từ thứ Hai, ngày sau hôm nay để trống", () => {
    const now = at(2026, 12, 21); // thứ Hai
    const calendar = practiceCalendar([], now, 4);
    expect(calendar.weeks).toHaveLength(4);
    expect(calendar.weeks.every(week => week.length === 7)).toBe(true);
    expect(new Date(calendar.weeks[0][0].time).getDay()).toBe(1);
    const last = calendar.weeks[3];
    expect(last[0].key).toBe("2026-12-21");
    expect(last[0].future).toBe(false);
    expect(last.slice(1).every(day => day.future)).toBe(true);
  });

  it("đếm lượt theo ngày, chia mức đậm nhạt và tính chuỗi ngày", () => {
    const now = at(2026, 12, 21, 20);
    const times = [
      at(2026, 12, 21, 8), at(2026, 12, 21, 9),
      at(2026, 12, 20), at(2026, 12, 19),
      at(2026, 12, 10), at(2026, 12, 10), at(2026, 12, 10), at(2026, 12, 10),
      at(2025, 1, 1), // quá xa, nằm ngoài lịch
    ];
    const calendar = practiceCalendar(times, now, 4);
    const days = calendar.weeks.flat();
    expect(days.find(day => day.key === "2026-12-21")?.count).toBe(2);
    expect(days.find(day => day.key === "2026-12-10")?.level).toBe(4);
    expect(days.find(day => day.key === "2026-12-19")?.level).toBe(1);
    expect(calendar.activeDays).toBe(4);
    expect(calendar.total).toBe(8);
    expect(calendar.currentRun).toBe(3);
    expect(calendar.longestRun).toBe(3);
  });

  it("chuỗi hiện tại vẫn giữ khi hôm nay chưa giải", () => {
    const now = at(2026, 12, 21, 7);
    const calendar = practiceCalendar([at(2026, 12, 20), at(2026, 12, 19)], now, 2);
    expect(calendar.currentRun).toBe(2);
  });
});
