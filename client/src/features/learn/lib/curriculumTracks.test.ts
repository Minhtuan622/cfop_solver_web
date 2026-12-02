import { describe, expect, it } from "vitest";
import { translate } from "@/lib/i18n";
import { applyFastMoves, invertAlgorithm, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { applyNxnMoves, nxnSolvedState } from "@/lib/nxnCube";
import { PARITY_ALGS } from "@/features/beginner/lib/fourByFourReduction";
import {
  ALL_LESSONS,
  FOUR_LESSONS,
  LESSONS,
  TRACKS,
  TRACK_STAGES,
  TWO_LESSONS,
  lessonsOfStage,
  lessonsOfTrack,
  stageKey,
} from "./curriculum";
import { milestoneFor, nextLesson, stageProgress, EMPTY_PROGRESS, type LearnProgress } from "./progress";
import type { SolveHistoryEntry } from "@/lib/solveHistory";

const algOf = (lessons: typeof LESSONS, id: string, name: string) =>
  lessons.find(lesson => lesson.id === id)!.algs!.find(alg => alg.name === name)!.alg;

/** Ô góc của 2×2 trên khối 3×3 (chỉ xét sticker góc). */
const CORNER_STICKERS = [0, 2, 6, 8];
const cornerState = (alg: string) => applyFastMoves(SOLVED_FAST_STATE, invertAlgorithm(alg));
const misplacedCorners = (state: string) => {
  const slots = [
    [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
    [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
  ];
  return slots.filter(slot => slot.some(index => state[index] !== SOLVED_FAST_STATE[index])).length;
};

describe("lộ trình 2×2 và 4×4", () => {
  it("mỗi chặng có bài, mọi bài và chặng có đủ chữ vi/en", () => {
    for (const track of TRACKS) {
      for (const stage of TRACK_STAGES[track]) {
        expect(lessonsOfStage(stage.id, track).length, `${track} ${stage.id}`).toBeGreaterThan(0);
        for (const field of ["title", "summary"]) {
          const key = `${stageKey(track, stage.id)}.${field}`;
          expect(translate("vi", key), key).not.toBe(key);
          expect(translate("en", key), key).not.toBe(key);
        }
        const milestone = `learn.milestone.${stage.milestone}`;
        expect(translate("vi", milestone), milestone).not.toBe(milestone);
      }
    }
    for (const lesson of [...TWO_LESSONS, ...FOUR_LESSONS]) {
      for (const key of ["title", "summary", ...Array.from({ length: lesson.steps }, (_, i) => `step${i + 1}`)]) {
        const full = `learn.${lesson.id}.${key}`;
        expect(translate("vi", full), full).not.toBe(full);
        expect(translate("en", full), full).not.toBe(full);
      }
      for (const alg of lesson.algs ?? []) if (alg.noteKey) expect(translate("vi", alg.noteKey), alg.noteKey).not.toBe(alg.noteKey);
      if (lesson.action) expect(translate("vi", lesson.action.labelKey)).not.toBe(lesson.action.labelKey);
    }
    for (const track of TRACKS) {
      expect(translate("vi", `learn.track.${track}`)).not.toBe(`learn.track.${track}`);
      if (track !== "333") {
        expect(translate("vi", `learn.path.title.${track}`)).not.toBe(`learn.path.title.${track}`);
        expect(translate("en", `learn.path.subtitle.${track}`)).not.toBe(`learn.path.subtitle.${track}`);
      }
    }
  });

  it("id bài không trùng giữa các loại khối", () => {
    expect(new Set(ALL_LESSONS.map(lesson => lesson.id)).size).toBe(ALL_LESSONS.length);
    expect(lessonsOfTrack("222")).toBe(TWO_LESSONS);
    expect(lessonsOfTrack("444")).toBe(FOUR_LESSONS);
    expect(lessonsOfTrack("333")).toBe(LESSONS);
  });

  it("alg 2×2 làm đúng việc đã mô tả", () => {
    const sune = cornerState(algOf(TWO_LESSONS, "p2-orient", "Sune"));
    expect(CORNER_STICKERS.filter(index => sune[index] === "U")).toEqual([6]);
    const anti = cornerState(algOf(TWO_LESSONS, "p2-orient", "Anti-Sune"));
    expect(CORNER_STICKERS.filter(index => anti[index] === "U")).toEqual([2]);
    // T-perm và Y-perm chỉ đổi chỗ hai góc, A-perm đổi vòng ba góc; tất cả giữ hướng góc.
    expect(misplacedCorners(cornerState(algOf(TWO_LESSONS, "p2-permute", "T-perm")))).toBe(2);
    expect(misplacedCorners(cornerState(algOf(TWO_LESSONS, "p2-permute", "Y-perm")))).toBe(2);
    expect(misplacedCorners(cornerState(algOf(TWO_LESSONS, "p2-permute", "A-perm")))).toBe(3);
    const t = cornerState(algOf(TWO_LESSONS, "p2-permute", "T-perm"));
    expect(CORNER_STICKERS.every(index => t[index] === "U")).toBe(true);
  });

  it("alg 4×4: 3-cycle tâm, 3-cycle wing và parity", () => {
    const solved = nxnSolvedState(4);
    const centers = new Set<number>();
    for (let i = 0; i < 96; i += 1) {
      const row = Math.floor((i % 16) / 4);
      const col = i % 4;
      if (row > 0 && row < 3 && col > 0 && col < 3) centers.add(i);
    }
    expect(centers.size).toBe(24);
    for (const alg of FOUR_LESSONS.find(lesson => lesson.id === "p4-centers")!.algs!) {
      const state = applyNxnMoves(4, solved, alg.alg);
      const changed = [...centers].filter(index => state[index] !== solved[index]).length;
      expect(changed, alg.name).toBeGreaterThanOrEqual(2);
      expect(changed, alg.name).toBeLessThanOrEqual(3);
    }
    const parity = FOUR_LESSONS.find(lesson => lesson.id === "p4-parity")!.algs!;
    expect(parity.map(alg => alg.alg)).toEqual([PARITY_ALGS.oll, PARITY_ALGS.pll]);
  });

  it("tiến độ và mốc theo từng loại khối", () => {
    expect(nextLesson(EMPTY_PROGRESS, "222")?.id).toBe(TWO_LESSONS[0]!.id);
    expect(nextLesson(EMPTY_PROGRESS, "444")?.id).toBe(FOUR_LESSONS[0]!.id);
    const progress: LearnProgress = { done: ["p2-intro", "p2-notation"], quizBest: 0 };
    expect(nextLesson(progress, "222")?.id).toBe("p2-layer1");
    expect(stageProgress(progress, 0, "222")).toEqual({ done: 2, total: 2 });
    expect(stageProgress(progress, 0, "444")).toEqual({ done: 0, total: 2 });
    expect(milestoneFor("lessons", progress, [], stageProgress(progress, 0, "222")).met).toBe(true);
    expect(milestoneFor("lessons", progress, [], stageProgress(progress, 0, "444")).met).toBe(false);

    const solve = (eventId: string, elapsedMs: number, createdAt: number): SolveHistoryEntry =>
      ({ eventId, elapsedMs, createdAt, penalty: "OK" }) as unknown as SolveHistoryEntry;
    const twos = [1, 2, 3, 4, 5].map(n => solve("222", 20_000, n));
    expect(milestoneFor("twoBasic", progress, twos).met).toBe(true);
    // Lượt 3×3 không tính cho mốc 2×2.
    expect(milestoneFor("twoBasic", progress, [...twos.slice(0, 4), solve("333", 5_000, 9)]).met).toBe(false);
    expect(milestoneFor("twoSpeed", progress, twos).met).toBe(false);
    const fours = [1, 2, 3].map(n => solve("444", 300_000, n));
    expect(milestoneFor("fourBasic", progress, fours).met).toBe(true);
    expect(milestoneFor("fourBasic", progress, [solve("444", 700_000, 4), ...fours.slice(0, 2)]).met).toBe(false);
  });
});
