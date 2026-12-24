import { describe, expect, it } from "vitest";
import { mascotAnimal, mascotState } from "./mascot";

const now = new Date(2026, 11, 24, 15);
/** `count` ngày liên tiếp, ngày cuối cách hôm nay `gap` ngày. */
const run = (count: number, gap = 0) =>
  Array.from({ length: count }, (_, index) => {
    const date = new Date(2026, 11, 24 - gap - index);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  });

describe("linh vật con giáp", () => {
  it("ngựa tới hết năm Bính Ngọ, từ Tết 6/2/2027 là dê", () => {
    expect(mascotAnimal(now)).toBe("horse");
    expect(mascotAnimal(new Date(2027, 1, 5, 23))).toBe("horse");
    expect(mascotAnimal(new Date(2027, 1, 6))).toBe("goat");
  });

  it("chưa luyện lần nào thì còn bé và thức", () => {
    expect(mascotState([], now)).toEqual({ size: 1, streak: 0, gap: null, sleeping: false, daysToGrow: 7 });
  });

  it("lớn lên ở ngày thứ 7 và thứ 30", () => {
    expect(mascotState(run(6), now)).toMatchObject({ size: 1, streak: 6, daysToGrow: 1 });
    expect(mascotState(run(7), now)).toMatchObject({ size: 2, streak: 7, daysToGrow: 23 });
    expect(mascotState(run(30), now)).toMatchObject({ size: 3, streak: 30, daysToGrow: null });
  });

  it("hôm nay chưa luyện thì chuỗi tới hôm qua vẫn còn", () => {
    expect(mascotState(run(8, 1), now)).toMatchObject({ size: 2, streak: 8, sleeping: false });
  });

  it("đứt chuỗi một hôm thì chưa ngủ, bỏ vài ngày mới ngủ, cỡ giữ nguyên", () => {
    expect(mascotState(run(8, 2), now)).toMatchObject({ size: 2, streak: 0, sleeping: false, daysToGrow: null });
    expect(mascotState(run(8, 3), now)).toMatchObject({ size: 2, streak: 0, sleeping: true });
  });

  it("bỏ qua ngày ở tương lai do máy chỉnh sai giờ", () => {
    expect(mascotState(["2027-01-05", ...run(2)], now)).toMatchObject({ streak: 2, gap: 0 });
  });
});
