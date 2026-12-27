import { describe, expect, it } from "vitest";
import { dailyDigest, dayKey } from "./dailyDigest";

const at = (year: number, month: number, day: number, hour = 12) =>
  new Date(year, month - 1, day, hour).getTime();

describe("dailyDigest", () => {
  it("đếm số solve trong ngày hôm nay", () => {
    const today = new Date(2026, 11, 27, 13);
    const y = today.getFullYear();
    const m = today.getMonth() + 1;
    const d = today.getDate();
    const entries = [
      { createdAt: at(y, m, d, 8) },
      { createdAt: at(y, m, d, 9) },
      { createdAt: at(y, m, d, 10) },
      { createdAt: at(y, m, d - 1, 9) },
    ];
    expect(dailyDigest(entries, today.getTime()).todayCount).toBe(3);
  });

  it("tính chuỗi ngày liên tục tính từ hôm nay", () => {
    const today = new Date(2026, 11, 27, 13);
    const y = today.getFullYear();
    const m = today.getMonth() + 1;
    const d = today.getDate();
    const entries = [
      { createdAt: at(y, m, d) },
      { createdAt: at(y, m, d - 1) },
      { createdAt: at(y, m, d - 2) },
      { createdAt: at(y, m, d - 4) },
    ];
    expect(dailyDigest(entries, today.getTime()).streak).toBe(3);
  });

  it("khi hôm nay chưa giải, đếm chuỗi tính từ hôm qua", () => {
    const today = new Date(2026, 11, 27, 13);
    const y = today.getFullYear();
    const m = today.getMonth() + 1;
    const d = today.getDate();
    const entries = [
      { createdAt: at(y, m, d - 1) },
      { createdAt: at(y, m, d - 2) },
    ];
    const digest = dailyDigest(entries, today.getTime());
    expect(digest.todayCount).toBe(0);
    expect(digest.streak).toBe(2);
  });

  it("chuỗi đứt khi thiếu ngày", () => {
    const today = new Date(2026, 11, 27, 13);
    const y = today.getFullYear();
    const m = today.getMonth() + 1;
    const d = today.getDate();
    expect(dailyDigest([{ createdAt: at(y, m, d - 3) }], today.getTime()).streak).toBe(0);
    expect(dayKey(at(y, m, d))).toBe(
      `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
    );
  });
});

describe("daily goal evidence and local calendar boundaries", () => {
  it("cannot reach today's goal or extend today's streak with future observations", () => {
    const now = at(2026, 12, 27, 8);
    const yesterday = { createdAt: at(2026, 12, 26) };
    const future = { createdAt: at(2026, 12, 27, 9) };
    expect(dailyDigest([yesterday, future], now)).toEqual({ todayCount: 0, streak: 1 });
    expect(dailyDigest([yesterday, future, { createdAt: now }], now)).toEqual({ todayCount: 1, streak: 2 });
    expect(dailyDigest([{ createdAt: now + 1 }], now)).toEqual({ todayCount: 0, streak: 0 });
  });

  it("ignores duplicate/deleted IDs and malformed dates, while counting distinct attempts at identical times", () => {
    const now = at(2026, 12, 27);
    const first = { id: "first", createdAt: now };
    const removed = { id: "removed", createdAt: now };
    expect(dailyDigest([
      first, { ...first }, { ...first, id: "second" },
      removed, { ...removed, deletedAt: 0 },
      { createdAt: now, deletedAt: now },
      { createdAt: Number.NaN }, { createdAt: -Number.MAX_VALUE }, { createdAt: Infinity },
    ], now)).toEqual({ todayCount: 2, streak: 1 });
    expect(dailyDigest([first], Number.NaN)).toEqual({ todayCount: 0, streak: 0 });
  });

  it("counts consecutive local calendar dates through a possible DST offset transition", () => {
    const now = at(2024, 3, 11);
    const rows = [9, 10, 11].map(day => ({ createdAt: at(2024, 3, day) }));
    expect(dailyDigest(rows, now)).toEqual({ todayCount: 1, streak: 3 });
  });
});
