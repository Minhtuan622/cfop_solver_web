// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { emptyBldProfile, gradeMemo, practiceStats, readBldProfile, recordPracticeAttempt, reviewStreak, setLetterScheme, writeBldProfile } from "./bldProfile";

const noon = (day: number) => new Date(2026, 7, day, 12).getTime();

describe("BLD review streak", () => {
  beforeEach(() => localStorage.clear());

  it("records real self-grades by local review day and counts the active streak", () => {
    let profile = emptyBldProfile();
    profile = gradeMemo(profile, { key: "formula:ACE", memo: "ACE", kind: "formula" }, "good", noon(23));
    profile = gradeMemo(profile, { key: "formula:ACF", memo: "ACF", kind: "formula" }, "good", noon(24));
    profile = gradeMemo(profile, { key: "formula:ACI", memo: "ACI", kind: "formula" }, "again", noon(25));

    expect(profile.reviewDays).toEqual(["2026-08-23", "2026-08-24", "2026-08-25"]);
    expect(reviewStreak(profile, noon(25))).toMatchObject({ current: 3, longest: 3, reviewedToday: true });
  });

  it("derives one-time legacy streak days from existing memo records", () => {
    const profile = emptyBldProfile();
    profile.memoRecords["formula:ACE"] = { key: "formula:ACE", memo: "ACE", kind: "formula", attempts: 1, lapses: 0, intervalDays: 1, dueAt: noon(26), lastReviewedAt: noon(25), lastGrade: "good" };
    writeBldProfile({ ...profile, reviewDays: [] });
    const stored = JSON.parse(localStorage.getItem("cfop-bld-profile-v1") ?? "{}");
    delete stored.reviewDays;
    localStorage.setItem("cfop-bld-profile-v1", JSON.stringify(stored));

    expect(readBldProfile().reviewDays).toEqual(["2026-08-25"]);
  });
});

describe("BLD profile v4: bảng chữ và luyện ghi nhớ", () => {
  beforeEach(() => localStorage.clear());

  it("hồ sơ cũ (v3) đọc ra bảng Speffz mặc định, ghi lại là version 4", () => {
    localStorage.setItem("cfop-bld-profile-v1", JSON.stringify({ schema: "cfop-bld-profile", version: 3, dailyGoal: 5 }));
    const profile = readBldProfile();
    expect(profile.letterScheme.edgeLetters.join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWX");
    expect(profile.practiceAttempts).toEqual([]);
    writeBldProfile(profile);
    expect(JSON.parse(localStorage.getItem("cfop-bld-profile-v1") ?? "{}").version).toBe(4);
  });

  it("lưu bảng chữ tuỳ chỉnh và bỏ qua bảng trùng chữ", () => {
    const custom = setLetterScheme(emptyBldProfile(), { ...emptyBldProfile().letterScheme, edgeLetters: "abcdefghijklmnopqrstuvwx".split("").reverse(), edgeBuffer: 5 }, 1000);
    writeBldProfile(custom);
    const read = readBldProfile();
    expect(read.letterScheme.edgeLetters[0]).toBe("X");
    expect(read.letterScheme.edgeBuffer).toBe(5);
    expect(read.letterSchemeUpdatedAt).toBe(1000);
    const duplicate = setLetterScheme(emptyBldProfile(), { ...emptyBldProfile().letterScheme, edgeLetters: Array(24).fill("A") });
    expect(duplicate.letterScheme.edgeLetters.join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWX");
  });

  it("ghi lượt luyện và thống kê", () => {
    let profile = emptyBldProfile();
    profile = recordPracticeAttempt(profile, { mode: "memo", ok: true, durationMs: 30_000, memoLength: 12 }, 10);
    profile = recordPracticeAttempt(profile, { mode: "memo", ok: false, durationMs: 50_000, memoLength: 12 }, 20);
    expect(practiceStats(profile, "memo")).toMatchObject({ total: 2, correct: 1, bestMs: 30_000 });
    expect(practiceStats(profile, "review").total).toBe(0);
  });
});
