import { describe, expect, it } from "vitest";
import { activeSeason, detectAudience, parseDecorChoice, parseRegionChoice, seasonOf, seasonPlacement } from "./season";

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

  it("các lễ theo ngày dương và Trung thu theo âm lịch", () => {
    expect(seasonOf(day(2027, 3, 8))).toBe("womensday");
    expect(seasonOf(day(2027, 4, 30))).toBe("reunification");
    expect(seasonOf(day(2027, 5, 1))).toBe("reunification");
    expect(seasonOf(day(2027, 9, 2))).toBe("nationalday");
    expect(seasonOf(day(2027, 9, 15))).toBe("midautumn");
    expect(seasonOf(day(2028, 10, 3))).toBe("midautumn");
    expect(seasonOf(day(2027, 9, 17))).toBeNull();
    expect(seasonOf(day(2027, 10, 20))).toBe("vnwomensday");
    expect(seasonOf(day(2027, 10, 31))).toBe("halloween");
    expect(seasonOf(day(2027, 11, 20))).toBe("teachersday");
    expect(seasonOf(day(2027, 7, 1))).toBeNull();
  });

  it("Valentine rơi trong mùa Tết thì dùng bộ chung", () => {
    expect(seasonOf(day(2027, 2, 11))).toBe("tet");
    expect(seasonOf(day(2027, 2, 12))).toBe("tetvalentine");
    expect(seasonOf(day(2027, 2, 14))).toBe("tetvalentine");
    expect(seasonOf(day(2027, 2, 15))).toBe("tet");
    expect(seasonOf(day(2029, 2, 14))).toBe("tetvalentine");
    expect(seasonOf(day(2032, 2, 14))).toBe("tetvalentine");
    expect(seasonOf(day(2028, 2, 14))).toBe("valentine");
    expect(seasonOf(day(2027, 2, 14), "world")).toBe("valentine");
  });

  it("ngoài Việt Nam chỉ có các ngày lễ chung", () => {
    const world = (year: number, month: number, date: number) => seasonOf(day(year, month, date), "world");
    expect(world(2026, 12, 24)).toBe("noel");
    expect(world(2027, 1, 1)).toBe("newyear");
    expect(world(2027, 2, 6)).toBeNull();
    expect(world(2029, 2, 14)).toBe("valentine");
    expect(world(2027, 3, 8)).toBe("womensday");
    expect(world(2027, 4, 28)).toBeNull();
    expect(world(2027, 5, 1)).toBe("labourday");
    expect(world(2027, 9, 2)).toBeNull();
    expect(world(2027, 9, 15)).toBeNull();
    expect(world(2027, 10, 20)).toBeNull();
    expect(world(2027, 10, 31)).toBe("halloween");
    expect(world(2027, 11, 20)).toBeNull();
    expect(activeSeason("tet", day(2027, 6, 1), "world")).toBe("tet");
  });

  it("đoán bộ ngày lễ theo múi giờ và ngôn ngữ", () => {
    expect(detectAudience("Asia/Ho_Chi_Minh", ["en-US"], "en")).toBe("vn");
    expect(detectAudience("Asia/Saigon", ["en-US"], "en")).toBe("vn");
    expect(detectAudience("Asia/Bangkok", ["vi-VN", "en"], "en")).toBe("vn");
    expect(detectAudience("Asia/Bangkok", ["en-VN"], "en")).toBe("vn");
    expect(detectAudience("Europe/Paris", ["fr-FR"], "vi")).toBe("vn");
    expect(detectAudience("Asia/Bangkok", ["th-TH"], "en")).toBe("world");
    expect(detectAudience("America/New_York", ["en-US"], "en")).toBe("world");
    expect(parseRegionChoice("world")).toBe("world");
    expect(parseRegionChoice("gì đó")).toBe("auto");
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
