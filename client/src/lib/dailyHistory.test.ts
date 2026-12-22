import { describe, expect, it } from "vitest";
import { dailyCompareToPrevious, dailyEventHistory, dailyResultOn, formatCountdown, isDailyBest, shortDateKey } from "./dailyHistory";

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

describe("so với lần chơi trước", () => {
  const rows = [
    { dateKey: "2026-12-21", eventId: "333", elapsedMs: 10_500, penalty: "none" as const },
    { dateKey: "2026-12-19", eventId: "333", elapsedMs: 11_000, penalty: "+2" as const },
    { dateKey: "2026-12-20", eventId: "222", elapsedMs: 3_000, penalty: "none" as const },
    { dateKey: "2026-12-18", eventId: "333", elapsedMs: 9_000, penalty: "none" as const },
  ];
  it("lấy lần gần nhất trước đó của cùng nội dung, tính cả phạt +2", () => {
    expect(dailyCompareToPrevious(rows, "2026-12-21", "333")).toEqual({ previousDateKey: "2026-12-19", diffMs: -2_500 });
    expect(dailyCompareToPrevious(rows, "2026-12-18", "333")).toBeNull();
    expect(dailyCompareToPrevious(rows, "2026-12-22", "333")).toBeNull();
    expect(dailyResultOn(rows, "2026-12-20", "222")?.elapsedMs).toBe(3_000);
  });
});

describe("isDailyBest", () => {
  const row = (dateKey: string, elapsedMs: number, penalty: "none" | "+2" | "DNF" = "none") => ({ dateKey, eventId: "333", elapsedMs, penalty });
  it("chỉ đúng khi nhanh hơn mọi ngày khác và đã có ít nhất 2 ngày khác", () => {
    const rows = [row("2026-12-22", 9_000), row("2026-12-21", 8_000, "+2"), row("2026-12-20", 1_000, "DNF")];
    expect(isDailyBest(rows, "2026-12-22", "333")).toBe(true);
    expect(isDailyBest(rows, "2026-12-21", "333")).toBe(false);
    expect(isDailyBest(rows.slice(0, 2), "2026-12-22", "333")).toBe(false);
  });
});
