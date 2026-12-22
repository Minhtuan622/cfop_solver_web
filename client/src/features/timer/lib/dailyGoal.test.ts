import { beforeEach, describe, expect, it } from "vitest";
import { reachesDailyGoal, readDailyGoal, writeDailyGoal } from "./dailyGoal";

beforeEach(() => window.localStorage.clear());

describe("dailyGoal", () => {
  it("mặc định tắt, chỉ nhận các mức có sẵn", () => {
    expect(readDailyGoal()).toBe(0);
    writeDailyGoal(50);
    expect(readDailyGoal()).toBe(50);
    window.localStorage.setItem("cfop-timer-daily-goal", "37");
    expect(readDailyGoal()).toBe(0);
  });

  it("báo đúng lượt chạm mục tiêu", () => {
    expect(reachesDailyGoal(49, 50)).toBe(true);
    expect(reachesDailyGoal(50, 50)).toBe(false);
    expect(reachesDailyGoal(0, 0)).toBe(false);
  });
});
