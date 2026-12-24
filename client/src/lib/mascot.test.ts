import { beforeEach, describe, expect, it } from "vitest";
import { MASCOT_ANIMALS, lunarNewYear, mascotAnimal, mascotState } from "./mascot";
import { levelOf, solveXp, solvesXp, studyXp, xpForLevel } from "./mascotXp";

const now = new Date(2026, 11, 24, 15);
/** `count` ngày liên tiếp, ngày cuối cách hôm nay `gap` ngày. */
const run = (count: number, gap = 0) =>
  Array.from({ length: count }, (_, index) => {
    const date = new Date(2026, 11, 24 - gap - index);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  });

describe("linh vật con giáp", () => {
  it("đổi con theo Tết âm lịch, đủ 12 con rồi quay vòng", () => {
    expect(mascotAnimal(now)).toBe("horse");
    expect(mascotAnimal(new Date(2027, 1, 5, 23))).toBe("horse");
    expect(mascotAnimal(new Date(2027, 1, 6))).toBe("goat");
    const years = Array.from({ length: 13 }, (_, i) => mascotAnimal(new Date(2026 + i, 5, 1)));
    expect(years).toEqual([...MASCOT_ANIMALS, "horse"]);
    expect(lunarNewYear(2028)).toEqual(new Date(2028, 0, 26));
  });

  it("chưa luyện lần nào thì cấp 1, khối 1×1 và thức", () => {
    expect(mascotState([], 0, now)).toEqual({ xp: 0, level: 1, size: 1, nextSizeLevel: 3, streak: 0, gap: null, sleeping: false });
  });

  it("lớn theo cấp, từ 1×1 tới 7×7", () => {
    const sizes = [1, 3, 6, 10, 15, 22, 30].map(level => mascotState(run(1), xpForLevel(level), now));
    expect(sizes.map(state => state.size)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(sizes.at(-1)?.nextSizeLevel).toBeNull();
    expect(mascotState(run(1), xpForLevel(3) - 1, now).size).toBe(1);
  });

  it("bỏ vài ngày thì ngủ nhưng không mất cấp", () => {
    expect(mascotState(run(8, 1), 500, now)).toMatchObject({ streak: 8, sleeping: false });
    expect(mascotState(run(8, 2), 500, now)).toMatchObject({ streak: 0, sleeping: false });
    expect(mascotState(run(8, 3), 500, now)).toMatchObject({ streak: 0, sleeping: true, level: 5 });
  });

  it("bỏ qua ngày ở tương lai do máy chỉnh sai giờ", () => {
    expect(mascotState(["2027-01-05", ...run(2)], 0, now)).toMatchObject({ streak: 2, gap: 0 });
  });
});

describe("kinh nghiệm", () => {
  beforeEach(() => window.localStorage.clear());

  it("khác nhau theo loại khối, DNF không tính, MBLD theo số khối giải được", () => {
    expect(solveXp({ eventId: "222", penalty: "none" })).toBe(5);
    expect(solveXp({ eventId: "777", penalty: "+2" })).toBe(80);
    expect(solveXp({ penalty: "none" })).toBe(10);
    expect(solveXp({ eventId: "333", penalty: "DNF" })).toBe(0);
    expect(solveXp({ eventId: "333mbf", penalty: "none", multiBlind: { solved: 4 } })).toBe(80);
    expect(solvesXp([{ eventId: "333", penalty: "none" }, { eventId: "444", penalty: "none" }])).toBe(35);
  });

  it("học bài và ôn công thức cũng được cộng", () => {
    expect(studyXp()).toBe(0);
    window.localStorage.setItem("cfop-learn-progress-v1", JSON.stringify({ done: ["s0-quiz"], quizBest: 9 }));
    window.localStorage.setItem("cfop-cfop-study-v1", JSON.stringify({ records: { a: { attempts: 3 }, b: { attempts: 2 } } }));
    expect(studyXp()).toBe(30 + 5 * 2);
  });

  it("cấp 2 cần 50, mỗi cấp sau cần thêm 50", () => {
    expect([xpForLevel(1), xpForLevel(2), xpForLevel(3), xpForLevel(4)]).toEqual([0, 50, 150, 300]);
    expect([levelOf(0), levelOf(49), levelOf(50), levelOf(149), levelOf(150)]).toEqual([1, 1, 2, 2, 3]);
  });
});
