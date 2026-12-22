// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { recordReviewDay, reviewStreak } from "./reviewStreak";
import { summarizeSession } from "./sessionSummary";

beforeEach(() => window.localStorage.clear());

const day = (date: number) => new Date(2026, 11, date, 9);

describe("chuỗi ngày ôn", () => {
  it("đếm ngày liên tiếp, giữ chuỗi khi hôm nay chưa ôn, đứt khi bỏ một ngày", () => {
    expect(reviewStreak(day(22))).toBe(0);
    for (const date of [19, 20, 21]) recordReviewDay(day(date));
    expect(reviewStreak(day(21))).toBe(3);
    expect(reviewStreak(day(22))).toBe(3);
    expect(reviewStreak(day(23))).toBe(0);
  });

  it("hoàn tác lượt đầu trong ngày thì gỡ ngày đó", () => {
    recordReviewDay(day(21));
    const forget = recordReviewDay(day(22));
    recordReviewDay(day(22))();
    expect(reviewStreak(day(22))).toBe(2);
    forget();
    expect(reviewStreak(day(22))).toBe(1);
  });
});

describe("tổng kết buổi luyện", () => {
  it("chỉ tính case chấm trong buổi", () => {
    const record = (lastReviewedAt: number, lastGrade: "again" | "good", lastMs: number) =>
      ({ lastReviewedAt, lastGrade, lastMs }) as never;
    expect(summarizeSession({ a: record(1, "good", 9000) }, 10)).toBeNull();
    expect(
      summarizeSession({ a: record(1, "good", 9000), b: record(11, "good", 2000), c: record(12, "again", 3000) }, 10)
    ).toEqual({ reviewed: 2, remembered: 1, averageMs: 2500 });
  });
});
