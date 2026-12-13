import { describe, expect, it } from "vitest";
import { translate } from "@/lib/i18n";
import "@/lib/i18n/learnPack";
import { learnWords } from "@/lib/i18n/learn";
import { learnFiveWords } from "@/lib/i18n/learn5x5";
import { learnSixWords } from "@/lib/i18n/learn6x6";
import { learnSevenWords } from "@/lib/i18n/learn7x7";
import { learnTrackWords } from "@/lib/i18n/learnTracks";
import { learnEventWords } from "@/lib/i18n/learnEvents";
import { applyFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import {
  ALL_LESSONS,
  FIVE_LESSONS,
  FOUR_LESSONS,
  TRACKS,
  TRACK_GROUPS,
  TRACK_STAGES,
  groupOfTrack,
  lessonsOfStage,
  lessonsOfTrack,
  stageKey,
  type LearnLesson,
  type TrackId,
} from "./curriculum";
import {
  BLD_LESSONS,
  FIVE_BLD_LESSONS,
  FOUR_BLD_LESSONS,
  MEGAMINX_LESSONS,
  FTO_LESSONS,
  OH_LESSONS,
  PYRAMINX_LESSONS,
  SKEWB_LESSONS,
} from "./curriculumEvents";
import { EMPTY_PROGRESS, milestoneFor, nextLesson } from "./progress";

const EVENT_TRACKS: TrackId[] = ["333oh", "333bf", "333fm", "333mbf", "444bf", "555bf", "pyram", "skewb", "minx", "fto", "sq1", "clock"];

const CORNERS = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
const EDGES = [[1, 46], [5, 10], [7, 19], [3, 37], [28, 25], [32, 16], [34, 52], [30, 43], [23, 12], [21, 41], [14, 48], [39, 50]];
/** Số góc và số cạnh 3×3 bị đổi chỗ hoặc xoay sau khi chạy `alg` từ khối đã giải. */
const disturbed = (alg: string) => {
  const state = applyFastMoves(SOLVED_FAST_STATE, alg);
  const count = (slots: number[][]) => slots.filter(slot => slot.some(index => state[index] !== SOLVED_FAST_STATE[index])).length;
  return { corners: count(CORNERS), edges: count(EDGES) };
};
const algOf = (lessons: readonly LearnLesson[], id: string, name: string) =>
  lessons.find(lesson => lesson.id === id)!.algs!.find(alg => alg.name === name)!.alg;

describe("lộ trình các event WCA còn lại", () => {
  it("mọi bài, chặng, mốc và nhãn có đủ chữ vi/en, số bước khớp", () => {
    for (const track of EVENT_TRACKS) {
      expect(TRACKS).toContain(track);
      for (const stage of TRACK_STAGES[track]) {
        expect(lessonsOfStage(stage.id, track).length, `${track} ${stage.id}`).toBeGreaterThan(0);
        for (const field of ["title", "summary"]) {
          const key = `${stageKey(track, stage.id)}.${field}`;
          expect(translate("vi", key), key).not.toBe(key);
          expect(translate("en", key), key).not.toBe(key);
        }
        const milestone = `learn.milestone.${stage.milestone}`;
        expect(translate("vi", milestone), milestone).not.toBe(milestone);
        expect(translate("en", milestone), milestone).not.toBe(milestone);
      }
      for (const key of [`learn.track.${track}`, `learn.path.title.${track}`, `learn.path.subtitle.${track}`]) {
        expect(translate("vi", key), key).not.toBe(key);
        expect(translate("en", key), key).not.toBe(key);
      }
      for (const lesson of lessonsOfTrack(track)) {
        for (const key of ["title", "summary", ...Array.from({ length: lesson.steps }, (_, i) => `step${i + 1}`)]) {
          const full = `learn.${lesson.id}.${key}`;
          expect(translate("vi", full), full).not.toBe(full);
          expect(translate("en", full), full).not.toBe(full);
        }
        const extra = `learn.${lesson.id}.step${lesson.steps + 1}`;
        expect(translate("vi", extra), extra).toBe(extra);
        for (const alg of lesson.algs ?? []) if (alg.noteKey) expect(translate("vi", alg.noteKey), alg.noteKey).not.toBe(alg.noteKey);
        if (lesson.action) expect(translate("vi", lesson.action.labelKey), lesson.action.labelKey).not.toBe(lesson.action.labelKey);
      }
    }
    for (const group of TRACK_GROUPS) expect(translate("vi", `learn.group.${group.id}`)).not.toBe(`learn.group.${group.id}`);
  });

  it("id bài không trùng, mọi event nằm đúng một nhóm", () => {
    expect(new Set(ALL_LESSONS.map(lesson => lesson.id)).size).toBe(ALL_LESSONS.length);
    const grouped = TRACK_GROUPS.flatMap(group => group.tracks);
    expect([...grouped].sort()).toEqual([...TRACKS].sort());
    for (const track of TRACKS) expect(TRACK_GROUPS.find(group => group.id === groupOfTrack(track))!.tracks).toContain(track);
    for (const track of EVENT_TRACKS) expect(nextLesson(EMPTY_PROGRESS, track)?.id).toBe(lessonsOfTrack(track)[0]!.id);
  });

  it("BLD luôn gọi là BLD, không dịch thành mù", () => {
    for (const dictionary of [learnWords, learnTrackWords, learnFiveWords, learnSixWords, learnSevenWords, learnEventWords]) {
      for (const [key, [vi]] of Object.entries(dictionary)) expect(vi, key).not.toMatch(/\bmù\b/i);
    }
  });

  it("alg 3×3 làm đúng việc đã mô tả", () => {
    const tPerm = algOf(OH_LESSONS, "oh-ll", "T-perm");
    expect(disturbed(tPerm)).toEqual({ corners: 2, edges: 2 });
    expect(algOf(BLD_LESSONS, "bf-op-edges", "T-perm")).toBe(tPerm);
    expect(disturbed(algOf(OH_LESSONS, "oh-ll", "Jb-perm"))).toEqual({ corners: 2, edges: 2 });
    expect(disturbed(algOf(BLD_LESSONS, "bf-op-corners", "Y-perm"))).toEqual({ corners: 2, edges: 2 });
    // Commutator: đúng ba góc hoặc đúng ba cạnh đổi vòng.
    expect(disturbed(algOf(BLD_LESSONS, "bf-3style", "[R U R', D]"))).toEqual({ corners: 3, edges: 0 });
    expect(disturbed(algOf(BLD_LESSONS, "bf-3style", "[M', U2]"))).toEqual({ corners: 0, edges: 3 });
    // T-perm đổi cạnh UR/UL và góc UFR/UBR: ô UR (index 10) nhận mảnh UL và ngược lại.
    const state = applyFastMoves(SOLVED_FAST_STATE, tPerm);
    expect([state[5], state[3]]).toEqual(["U", "U"]);
    expect([state[10], state[37]]).toEqual(["L", "R"]);
  });

  it("alg FTO đổi vòng đúng số mảnh đã mô tả và có chu kỳ 3", async () => {
    const [{ puzzles }, { Alg }] = await Promise.all([import("cubing/puzzles"), import("cubing/alg")]);
    const kpuzzle = await puzzles.fto.kpuzzle();
    const solved = kpuzzle.defaultPattern();
    const run = (alg: string, times = 1) => {
      let pattern = solved;
      for (let i = 0; i < times; i += 1) pattern = pattern.applyAlg(new Alg(alg));
      return pattern;
    };
    // Thứ tự orbit của cubing.js: góc (6), tâm tam giác (24), cạnh (12).
    const [cornerOrbit, centreOrbit, edgeOrbit] = Object.keys(solved.patternData);
    const moved = (pattern: typeof solved, orbit: string) =>
      pattern.patternData[orbit]!.pieces.filter((piece, index) => piece !== solved.patternData[orbit]!.pieces[index]).length;
    /** Mảnh đứng nguyên chỗ nhưng bị xoay hướng. */
    const twisted = (pattern: typeof solved) =>
      Object.keys(pattern.patternData).some(orbit =>
        pattern.patternData[orbit]!.pieces.some(
          (piece, index) => piece === solved.patternData[orbit]!.pieces[index] && pattern.patternData[orbit]!.orientation[index] !== solved.patternData[orbit]!.orientation[index]
        )
      );
    const expected: Record<string, [number, number, number]> = {
      "Edge 3-cycle": [0, 0, 3],
      "Triple 3-cycle": [3, 6, 0],
      "Triangle 3-cycle": [0, 3, 0],
    };
    for (const lesson of FTO_LESSONS) {
      for (const { name, alg } of lesson.algs ?? []) {
        if (!expected[name]) continue;
        const once = run(alg);
        expect([moved(once, cornerOrbit!), moved(once, centreOrbit!), moved(once, edgeOrbit!)], name).toEqual(expected[name]);
        expect(twisted(once), name).toBe(false);
        expect(JSON.stringify(run(alg, 3).patternData), name).toBe(JSON.stringify(solved.patternData));
      }
    }
    expect(Object.keys(expected).every(name => FTO_LESSONS.some(l => l.algs?.some(a => a.name === name)))).toBe(true);
    // Lát giữa không đụng góc nào.
    expect(moved(run("2BL"), cornerOrbit!)).toBe(0);
    expect(moved(run("BL"), cornerOrbit!)).toBe(3);
  });

  it("alg 4×4 và 5×5 BLD dùng đúng công thức đã kiểm ở lộ trình 4×4 và 5×5", () => {
    const same = (a: readonly LearnLesson[], idA: string, b: readonly LearnLesson[], idB: string) =>
      expect(a.find(l => l.id === idA)!.algs!.map(x => x.alg)).toEqual(expect.arrayContaining(b.find(l => l.id === idB)!.algs!.map(x => x.alg).slice(0, 1)));
    same(FOUR_BLD_LESSONS, "b4-exec", FOUR_LESSONS, "p4-centers");
    same(FOUR_BLD_LESSONS, "b4-parity", FOUR_LESSONS, "p4-bld");
    same(FIVE_BLD_LESSONS, "b5-pieces", FIVE_LESSONS, "p5-centers");
    expect(algOf(FOUR_BLD_LESSONS, "b4-exec", "Wing 3-cycle")).toBe(algOf(FOUR_LESSONS, "p4-edges", "Wing 3-cycle"));
    expect(algOf(FIVE_BLD_LESSONS, "b5-pieces", "Midge 3-cycle")).toBe(algOf(FIVE_LESSONS, "p5-edges", "Midge 3-cycle"));
  });

  it("alg Pyraminx, Skewb và Megaminx làm đúng việc đã mô tả", async () => {
    const [{ puzzles }, { Alg }] = await Promise.all([import("cubing/puzzles"), import("cubing/alg")]);
    const patternAfter = async (id: "pyraminx" | "skewb" | "megaminx", alg: string, times = 1) => {
      const kpuzzle = await puzzles[id].kpuzzle();
      const solved = kpuzzle.defaultPattern();
      let pattern = solved;
      for (let i = 0; i < times; i += 1) pattern = pattern.applyAlg(new Alg(alg));
      return { solved, pattern };
    };
    const changed = (before: number[], after: number[]) => after.map((v, i) => (v !== before[i] ? i : -1)).filter(i => i >= 0);
    // Pyraminx: đổi vòng đúng ba cạnh, không đụng axial và tip; lặp ba lần về chỗ cũ.
    for (const name of ["U R U' R'", "R U R' U'", "R' L R L'"]) {
      const alg = PYRAMINX_LESSONS.find(l => l.id === "py-edges")!.algs!.find(a => a.name === name)!.alg;
      const { solved, pattern } = await patternAfter("pyraminx", alg);
      const edges = pattern.patternData.EDGES!;
      expect(changed(solved.patternData.EDGES!.pieces, edges.pieces), name).toHaveLength(3);
      expect(pattern.patternData.CORNERS, name).toEqual(solved.patternData.CORNERS);
      expect(pattern.patternData.CORNERS2, name).toEqual(solved.patternData.CORNERS2);
      const flips = changed(solved.patternData.EDGES!.orientation, edges.orientation).length;
      expect(flips, name).toBe(name === "R' L R L'" ? 2 : 0);
      const thrice = await patternAfter("pyraminx", alg, 3);
      expect(thrice.pattern.isIdentical?.(thrice.solved) ?? JSON.stringify(thrice.pattern.patternData) === JSON.stringify(thrice.solved.patternData)).toBe(true);
    }
    // Chữ thường chỉ xoay tip.
    const tip = await patternAfter("pyraminx", "r");
    expect(tip.pattern.patternData.EDGES).toEqual(tip.solved.patternData.EDGES);
    expect(tip.pattern.patternData.CORNERS).toEqual(tip.solved.patternData.CORNERS);
    // Trigger Skewb và Megaminx có chu kỳ 6.
    for (const [id, alg] of [
      ["skewb", SKEWB_LESSONS.find(l => l.id === "sk-notation")!.algs![1]!.alg],
      ["skewb", SKEWB_LESSONS.find(l => l.id === "sk-notation")!.algs![2]!.alg],
      ["megaminx", MEGAMINX_LESSONS.find(l => l.id === "mx-notation")!.algs![0]!.alg],
    ] as const) {
      const once = await patternAfter(id, alg);
      expect(JSON.stringify(once.pattern.patternData), alg).not.toBe(JSON.stringify(once.solved.patternData));
      for (const times of [2, 3]) {
        const partial = await patternAfter(id, alg, times);
        expect(JSON.stringify(partial.pattern.patternData), `${alg} x${times}`).not.toBe(JSON.stringify(partial.solved.patternData));
      }
      const six = await patternAfter(id, alg, 6);
      expect(JSON.stringify(six.pattern.patternData), alg).toBe(JSON.stringify(six.solved.patternData));
    }
  });

  it("mốc theo event: BLD đo tỉ lệ thành công và lượt tốt nhất", () => {
    const solve = (eventId: string, elapsedMs: number, createdAt: number, penalty = "OK"): SolveHistoryEntry =>
      ({ eventId, elapsedMs, createdAt, penalty }) as unknown as SolveHistoryEntry;
    const history = [solve("333bf", 400_000, 1), solve("333bf", 0, 2, "DNF"), solve("333bf", 300_000, 3), solve("333bf", 170_000, 4)];
    expect(milestoneFor("bfBasic", EMPTY_PROGRESS, history)).toMatchObject({ met: true, have: 3, need: 3 });
    expect(milestoneFor("bfBasic", EMPTY_PROGRESS, history.slice(0, 3))).toMatchObject({ met: false, have: 2 });
    expect(milestoneFor("bfSpeed", EMPTY_PROGRESS, history).met).toBe(true);
    expect(milestoneFor("bfSpeed", EMPTY_PROGRESS, history.slice(0, 3)).met).toBe(false);
    expect(milestoneFor("bf4Basic", EMPTY_PROGRESS, history).met).toBe(false);
    const pyram = [1, 2, 3, 4, 5].map(n => solve("pyram", 80_000, n));
    expect(milestoneFor("pyBasic", EMPTY_PROGRESS, pyram).met).toBe(true);
    expect(milestoneFor("pyBasic", EMPTY_PROGRESS, [...pyram.slice(0, 4), solve("pyram", 95_000, 9)]).met).toBe(false);
    expect(milestoneFor("pySpeed", EMPTY_PROGRESS, pyram).met).toBe(false);
    expect(milestoneFor("pySpeed", EMPTY_PROGRESS, pyram.map(entry => ({ ...entry, elapsedMs: 8_000 }))).met).toBe(true);
    expect(milestoneFor("ohBasic", EMPTY_PROGRESS, pyram).met).toBe(false);
    expect(milestoneFor("lessons", EMPTY_PROGRESS, [], { done: 4, total: 4 }).met).toBe(true);
  });
});
