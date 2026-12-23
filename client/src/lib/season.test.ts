import { describe, expect, it } from "vitest";
import { activeSeason, parseDecorChoice, seasonOf, seasonPlacement } from "./season";

const day = (year: number, month: number, date: number) => new Date(year, month - 1, date, 12);

describe("trang trí theo mùa", () => {
  it("Giáng sinh tới 29/12, rồi Tết Dương lịch tới 3/1", () => {
    expect(seasonOf(day(2026, 11, 30))).toBeNull();
    expect(seasonOf(day(2026, 12, 1))).toBe("noel");
    expect(seasonOf(day(2026, 12, 29))).toBe("noel");
    expect(seasonOf(day(2026, 12, 30))).toBe("newyear");
    expect(seasonOf(day(2027, 1, 3))).toBe("newyear");
    expect(seasonOf(day(2027, 1, 4))).toBeNull();
  });

  it("Tết 2027 (mùng 1 là 6/2): bật từ 22/1 tới mùng 10", () => {
    expect(seasonOf(day(2027, 1, 21))).toBeNull();
    expect(seasonOf(day(2027, 1, 22))).toBe("tet");
    expect(seasonOf(day(2027, 2, 6))).toBe("tet");
    expect(seasonOf(day(2027, 2, 15))).toBe("tet");
    expect(seasonOf(day(2027, 2, 16))).toBeNull();
  });

  it("người dùng chọn hẳn hoặc tắt thì không theo ngày", () => {
    expect(activeSeason("off", day(2026, 12, 24))).toBeNull();
    expect(activeSeason("tet", day(2026, 12, 24))).toBe("tet");
    expect(activeSeason("noel", day(2027, 6, 1))).toBe("noel");
    expect(activeSeason("auto", day(2027, 6, 1))).toBeNull();
    expect(parseDecorChoice("gì đó")).toBe("auto");
  });

  it("trang bấm giờ không có tuyết rơi hay khung cảnh, trang chủ có đủ", () => {
    expect(seasonPlacement("/timer")).toMatchObject({ scene: false, falling: false });
    expect(seasonPlacement("/")).toMatchObject({ scene: true, falling: true, sceneOnDesktop: true });
    expect(seasonPlacement("/learn/solve").sceneOnDesktop).toBe(false);
    expect(seasonPlacement("/community/chat/5").falling).toBe(false);
  });
});
