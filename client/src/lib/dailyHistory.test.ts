import { describe, expect, it } from "vitest";
import { dailyEventHistory, formatCountdown, shortDateKey } from "./dailyHistory";

describe("dailyEventHistory", () => {
  it("lấy đúng nội dung, cũ trước mới sau, tính tốt nhất và trung bình bỏ DNF", () => {
    const rows = [
      { dateKey: "2026-12-21", eventId: "333", elapsedMs: 10_000, penalty: "none" as const },
      { dateKey: "2026-12-20", eventId: "222", elapsedMs: 3_000, penalty: "none" as const },
      { dateKey: "2026-12-19", eventId: "333", elapsedMs: 8_000, penalty: "+2" as const },
      { dateKey: "2026-12-18", eventId: "333", elapsedMs: 9_000, penalty: "DNF" as const },
    ];
    const history = dailyEventHistory(rows, "333");
    expect(history.rows.map(row => row.dateKey)).toEqual(["2026-12-18", "2026-12-19", "2026-12-21"]);
    expect(history.best).toBe(10_000);
    expect(history.mean).toBe(10_000);
    expect(history.rows[0]!.ms).toBeNull();
    expect(history.rows[0]!.height).toBe(1);
    expect(history.rows.filter(row => row.best)).toHaveLength(2);
  });

  it("giữ tối đa số ngày yêu cầu", () => {
    const rows = Array.from({ length: 20 }, (_, i) => ({ dateKey: `2026-12-${String(i + 1).padStart(2, "0")}`, eventId: "333", elapsedMs: 9_000 + i * 100, penalty: "none" as const }));
    const history = dailyEventHistory(rows, "333");
    expect(history.rows).toHaveLength(14);
    expect(history.rows[0]!.dateKey).toBe("2026-12-07");
    expect(history.rows[0]!.height).toBeCloseTo(0.2);
  });

  it("ngày ngắn gọn", () => expect(shortDateKey("2026-12-21")).toBe("21/12"));
});

describe("đếm ngược thử thách mới", () => {
  it("hiện giờ:phút:giây, làm tròn lên giây", () => {
    expect(formatCountdown(5 * 3_600_000 + 7 * 60_000 + 3_200)).toBe("5:07:04");
    expect(formatCountdown(0)).toBe("0:00:00");
    expect(formatCountdown(-5)).toBe("0:00:00");
  });
});
