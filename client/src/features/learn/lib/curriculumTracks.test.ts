import { describe, expect, it } from "vitest";
import { translate } from "@/lib/i18n";
import "@/lib/i18n/learnPack";
import { applyFastMoves, invertAlgorithm, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { applyNxnMoves, nxnSolvedState, parseNxnMoves } from "@/lib/nxnCube";
import { getCubeModel, pieceHomes, rotationToCornerHome } from "@/features/beginner/lib/bigCube/bigCubeModel";
import { reduceBigToThreeByThree } from "@/features/beginner/lib/bigCube/bigCubeSolver";
import { PARITY_ALGS, threeByThreeParity } from "@/features/beginner/lib/fourByFourReduction";
import {
  ALL_LESSONS,
  FIVE_LESSONS,
  FOUR_LESSONS,
  LESSONS,
  SEVEN_LESSONS,
  SIX_LESSONS,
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

describe("lộ trình 2×2, 4×4 và 5×5", () => {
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
    for (const lesson of [...TWO_LESSONS, ...FOUR_LESSONS, ...FIVE_LESSONS, ...SIX_LESSONS, ...SEVEN_LESSONS]) {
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
    expect(lessonsOfTrack("555")).toBe(FIVE_LESSONS);
    expect(lessonsOfTrack("666")).toBe(SIX_LESSONS);
    expect(lessonsOfTrack("777")).toBe(SEVEN_LESSONS);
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
    // Người học chạy parity khi F2L đã xong: công thức chỉ được đụng tầng cuối.
    for (const alg of parity) {
      const state = applyNxnMoves(4, solved, alg.alg);
      for (let i = 0; i < 96; i += 1) {
        const face = Math.floor(i / 16);
        const row = Math.floor((i % 16) / 4);
        // URFDLB: mặt D và ba hàng dưới của bốn mặt bên thuộc hai tầng đầu.
        if (face === 3 || (face !== 0 && row > 0)) expect(state[i], `${alg.name} ${i}`).toBe(solved[i]);
      }
    }
  });

  it("alg parity BLD 4×4 đổi hai góc và ba cặp wing, đúng như bài học ghi", () => {
    const model = getCubeModel(4);
    const solved = Uint8Array.from(nxnSolvedState(4), letter => "URFDLB".indexOf(letter));
    const after = model.apply(solved, parseNxnMoves("Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2"));
    const moved = (label: string) => pieceHomes(model, model.orbitByLabel(label), after).filter((home, id) => home !== id).length;
    expect([moved("corner"), moved("wing1")]).toEqual([2, 6]);
  });

  it("alg 5×5: 3-cycle tâm X, tâm T, wing, cạnh giữa và parity", () => {
    const model = getCubeModel(5);
    const solved = Uint8Array.from(nxnSolvedState(5), letter => "URFDLB".indexOf(letter));
    const displaced = (alg: string, label: string) => {
      const after = model.apply(solved, parseNxnMoves(alg));
      const orbit = model.orbitByLabel(label);
      return label.startsWith("center")
        ? orbit.pieces.filter(stickers => stickers.some(sticker => after[sticker] !== solved[sticker])).length
        : pieceHomes(model, orbit, after).filter((home, id) => home !== id).length;
    };
    const algs = (id: string) => FIVE_LESSONS.find(lesson => lesson.id === id)!.algs!;
    const others = (keep: string) => ["corner", "wing2", "midge", "center:2,2", "center:0,2"].filter(label => label !== keep);
    const [xCenter, tCenter] = algs("p5-centers");
    expect(displaced(xCenter!.alg, "center:2,2")).toBe(3);
    for (const label of others("center:2,2")) expect(displaced(xCenter!.alg, label), label).toBe(0);
    expect(displaced(tCenter!.alg, "center:0,2")).toBeGreaterThanOrEqual(2);
    for (const label of others("center:0,2")) expect(displaced(tCenter!.alg, label), label).toBe(0);
    const [wing, midge] = algs("p5-edges");
    expect(displaced(wing!.alg, "wing2")).toBe(3);
    for (const label of others("wing2")) expect(displaced(wing!.alg, label), label).toBe(0);
    expect(displaced(midge!.alg, "midge")).toBe(3);
    for (const label of others("midge")) expect(displaced(midge!.alg, label), label).toBe(0);
    const [parity] = algs("p5-parity");
    expect([displaced(parity!.alg, "corner"), displaced(parity!.alg, "midge"), displaced(parity!.alg, "wing2")]).toEqual([2, 2, 6]);
    expect(displaced(parity!.alg, "center:2,2") + displaced(parity!.alg, "center:0,2")).toBe(0);
  });

  it("alg 6×6: 3-cycle tâm, 3-cycle wing và parity OLL", () => {
    const model = getCubeModel(6);
    const solved = Uint8Array.from(nxnSolvedState(6), letter => "URFDLB".indexOf(letter));
    const labels = ["corner", "wing1", "wing3", "center:1,1", "center:3,3", "center:1,3", "center:1,3#2"];
    const displaced = (state: Uint8Array, label: string) => {
      const orbit = model.orbitByLabel(label);
      return label.startsWith("center")
        ? orbit.pieces.filter(stickers => stickers.some(sticker => state[sticker] !== solved[sticker])).length
        : pieceHomes(model, orbit, state).filter((home, id) => home !== id).length;
    };
    const algs = (id: string) => SIX_LESSONS.find(lesson => lesson.id === id)!.algs!;
    const only = (alg: string, keep: string, count: number) => {
      const after = model.apply(solved, parseNxnMoves(alg));
      // Mảnh tâm cùng màu giống hệt nhau: 3-cycle có hai mảnh cùng mặt chỉ đổi màu ở hai ô.
      if (keep.startsWith("center")) expect(displaced(after, keep), alg).toBeGreaterThanOrEqual(2);
      else expect(displaced(after, keep), alg).toBe(count);
      for (const label of labels.filter(item => item !== keep)) expect(displaced(after, label), `${alg} ${label}`).toBe(0);
    };
    const [centerA, centerB] = algs("p6-centers");
    only(centerA!.alg, "center:1,3#2", 3);
    only(centerB!.alg, "center:1,3", 3);
    const [outer, inner] = algs("p6-edges");
    only(outer!.alg, "wing3", 3);
    only(inner!.alg, "wing1", 3);
    // Parity OLL: tâm và wing vẫn ghép đủ, nhưng 3×3 thu được có cạnh lật (OLL) mà 3×3 thật không có.
    const [parity] = algs("p6-parity");
    const after = model.apply(solved, parseNxnMoves(parity!.alg));
    const turned = model.apply(after, parseNxnMoves(rotationToCornerHome(model, after).join(" ")));
    for (const label of ["center:1,1", "center:3,3", "center:1,3", "center:1,3#2"]) expect(displaced(turned, label), label).toBe(0);
    expect(threeByThreeParity(reduceBigToThreeByThree(6, turned))).toEqual({ oll: true, pll: false });
  });

  it("alg 7×7: 3-cycle từng loại tâm, wing, cạnh giữa và parity cạnh", () => {
    const model = getCubeModel(7);
    const solved = Uint8Array.from(nxnSolvedState(7), letter => "URFDLB".indexOf(letter));
    const labels = model.orbits.filter(orbit => orbit.label !== "fixed").map(orbit => orbit.label);
    const moved = (alg: string, label: string) => {
      const after = model.apply(solved, parseNxnMoves(alg));
      const orbit = model.orbitByLabel(label);
      return label.startsWith("center")
        ? orbit.pieces.flatMap((stickers, id) => (stickers.some(sticker => after[sticker] !== solved[sticker]) ? [id] : []))
        : pieceHomes(model, orbit, after).flatMap((home, id) => (home !== id ? [id] : []));
    };
    const only = (alg: string, keep: string, count: number) => {
      if (keep.startsWith("center")) expect(moved(alg, keep).length, alg).toBeGreaterThanOrEqual(2);
      else expect(moved(alg, keep).length, alg).toBe(count);
      for (const label of labels.filter(item => item !== keep)) expect(moved(alg, label), `${alg} ${label}`).toEqual([]);
    };
    const algs = (id: string) => SEVEN_LESSONS.find(lesson => lesson.id === id)!.algs!;
    const [xOuter, xInner, oblique, tCenter] = algs("p7-centers");
    only(xOuter!.alg, "center:4,4", 3);
    only(xInner!.alg, "center:2,2", 3);
    only(oblique!.alg, "center:2,4#2", 3);
    only(tCenter!.alg, "center:0,4", 3);
    const [wingOuter, wingInner, midge] = algs("p7-edges");
    only(wingOuter!.alg, "wing4", 3);
    only(wingInner!.alg, "wing2", 3);
    only(midge!.alg, "midge", 3);
    // Parity cạnh: đổi chỗ đúng hai wing cùng loại của cạnh UF.
    const [parityOuter, parityInner] = algs("p7-parity");
    for (const [alg, label] of [
      [parityOuter!.alg, "wing4"],
      [parityInner!.alg, "wing2"],
    ] as const) {
      only(alg, label, 2);
      const orbit = model.orbitByLabel(label);
      expect(moved(alg, label).map(id => model.name(orbit, id).slice(0, 2)), alg).toEqual(["UF", "UF"]);
    }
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
    expect(nextLesson(EMPTY_PROGRESS, "555")?.id).toBe(FIVE_LESSONS[0]!.id);
    expect(nextLesson(EMPTY_PROGRESS, "666")?.id).toBe(SIX_LESSONS[0]!.id);
    expect(nextLesson(EMPTY_PROGRESS, "777")?.id).toBe(SEVEN_LESSONS[0]!.id);
    const fives = [1, 2, 3].map(n => solve("555", 600_000, n));
    expect(milestoneFor("fiveBasic", progress, fives).met).toBe(true);
    expect(milestoneFor("fiveBasic", progress, [solve("555", 1_000_000, 4), ...fives.slice(0, 2)]).met).toBe(false);
    expect(milestoneFor("fiveBasic", progress, fours).met).toBe(false);
    const fiveAverage = [1, 2, 3, 4, 5].map(n => solve("555", 200_000, n));
    expect(milestoneFor("fiveSpeed", progress, fiveAverage).met).toBe(true);
    expect(milestoneFor("fiveSpeed", progress, fiveAverage.map(entry => ({ ...entry, elapsedMs: 300_000 }))).met).toBe(false);
    const sixes = [1, 2, 3].map(n => solve("666", 1_200_000, n));
    expect(milestoneFor("sixBasic", progress, sixes).met).toBe(true);
    expect(milestoneFor("sixBasic", progress, [solve("666", 1_600_000, 4), ...sixes.slice(0, 2)]).met).toBe(false);
    expect(milestoneFor("sixBasic", progress, fiveAverage).met).toBe(false);
    const sixAverage = [1, 2, 3, 4, 5].map(n => solve("666", 400_000, n));
    expect(milestoneFor("sixSpeed", progress, sixAverage).met).toBe(true);
    expect(milestoneFor("sixSpeed", progress, sixAverage.map(entry => ({ ...entry, elapsedMs: 500_000 }))).met).toBe(false);
    const sevens = [1, 2, 3].map(n => solve("777", 1_800_000, n));
    expect(milestoneFor("sevenBasic", progress, sevens).met).toBe(true);
    expect(milestoneFor("sevenBasic", progress, [solve("777", 2_200_000, 4), ...sevens.slice(0, 2)]).met).toBe(false);
    expect(milestoneFor("sevenBasic", progress, sixes).met).toBe(false);
    const sevenAverage = [1, 2, 3, 4, 5].map(n => solve("777", 550_000, n));
    expect(milestoneFor("sevenSpeed", progress, sevenAverage).met).toBe(true);
    expect(milestoneFor("sevenSpeed", progress, sevenAverage.map(entry => ({ ...entry, elapsedMs: 650_000 }))).met).toBe(false);
  });
});
