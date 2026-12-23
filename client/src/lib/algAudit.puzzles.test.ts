import { Alg } from "cubing/alg";
import type { KPattern } from "cubing/kpuzzle";
import { puzzles } from "cubing/puzzles";
import { describe, expect, it } from "vitest";
import { FIVE_BY_FIVE_L2E_CASES } from "@/features/fiveByFiveL2E/lib/l2eData";
import { invertFiveByFiveL2EAlgorithm } from "@/features/fiveByFiveL2E/lib/l2eAlg";
import { FTO_LESSONS } from "@/features/learn/lib/curriculumEvents";
import { OLL_PARITY_CASES_SOURCE, PLL_PARITY_CASES_SOURCE } from "@/features/fourByFourParity/lib/fourByFourParityData";
import { fourByFourParityScrambleOf } from "@/features/fourByFourParity/lib/fourByFourParityAlg";
import { reduceToThreeByThree, threeByThreeParity } from "@/features/beginner/lib/fourByFourReduction";
import { PYRAMINX_CATALOG } from "@/features/pyraminx/lib/pyraminxData";
import { invertPyraminxAlgorithm } from "@/features/pyraminx/lib/pyraminxAlg";
import { SKEWB_CATALOG } from "@/features/skewb/lib/skewbData";
import { toPlayerSkewb } from "@/features/skewb/lib/skewbAlg";
import { TWO_BY_TWO_CATALOG } from "@/features/twoByTwo/lib/twoByTwoCatalog";
import { applyNxnMoves, nxnSolvedState } from "@/lib/nxnCube";

const nxn = (n: number, moves: string) => [...applyNxnMoves(n, nxnSolvedState(n), moves)].join("");
const face = (state: string, n: number, index: number) => state.slice(index * n * n, (index + 1) * n * n);
const inverse = (algorithm: string) => new Alg(algorithm).invert().toString();
const ROTATIONS = ["", "x", "x2", "x'", "z", "z'"].flatMap(a => ["", "y", "y2", "y'"].map(b => `${a} ${b}`.trim()));
const key = (pattern: KPattern) => JSON.stringify(pattern.patternData);

describe("kiểm định công thức skewb (ký hiệu Sarah)", () => {
  it("mọi công thức giữ nguyên tầng đầu", async () => {
    const solved = (await puzzles.skewb!.kpuzzle()).defaultPattern();
    // Một tầng = bốn góc nối nhau qua phép xoay y và tâm của mặt đó.
    const layers = [[0, 1, 3, 6], [2, 4, 5, 7]].flatMap(corners => [2, 3].map(center => ({ corners, center })));
    const keepsLayer = (pattern: KPattern) =>
      ROTATIONS.some(rotation => {
        const turned = rotation ? pattern.applyAlg(rotation) : pattern;
        const { CORNERS, CENTERS } = turned.patternData;
        return layers.some(
          ({ corners, center }) =>
            corners.every(i => CORNERS!.pieces[i] === i && CORNERS!.orientation[i] === 0) &&
            CENTERS!.pieces[center] === center,
        );
      });
    const wrong = SKEWB_CATALOG.filter(item => !keepsLayer(solved.applyAlg(inverse(toPlayerSkewb(item.algorithm)))));
    expect(wrong.map(item => item.id)).toEqual([]);
  });
});

describe("kiểm định công thức pyraminx", () => {
  it("LL chỉ đụng tầng trên; 35 case L4E khác nhau, đủ mọi thế", async () => {
    const solved = (await puzzles.pyraminx!.kpuzzle()).defaultPattern();
    // Cạnh tầng trên (0, 1, 5) và cạnh khe còn lại (2) là bốn cạnh của bước L4E.
    const allowed = (family: string) => (family === "ll" ? [0, 1, 5] : [0, 1, 2, 5]);
    const normalised = (algorithm: string) =>
      ["", "U", "U'"]
        .map(auf => `${invertPyraminxAlgorithm(algorithm)} ${auf}`.trim())
        .find(moves => solved.applyAlg(moves).patternData.CORNERS!.orientation[0] === 0)!;
    const classes = new Map<string, string>();
    const duplicates: string[] = [];
    for (const item of PYRAMINX_CATALOG) {
      const moves = normalised(item.algorithm);
      const { EDGES } = solved.applyAlg(moves).patternData;
      const changed = EDGES!.pieces.flatMap((piece, i) => (piece === i && !EDGES!.orientation[i] ? [] : [i]));
      expect(allowed(item.family).some(i => changed.includes(i)), item.id).toBe(true);
      expect(changed.filter(i => !allowed(item.family).includes(i)), item.id).toEqual([]);
      if (item.family !== "l4e") continue;
      const orbit = [["", ""], ["U", "U'"], ["U'", "U"]]
        .map(([before, after]) => key(solved.applyAlg(`${before} ${moves} ${after}`.trim())))
        .sort()[0]!;
      if (classes.has(orbit)) duplicates.push(`${classes.get(orbit)} = ${item.id}`);
      classes.set(orbit, item.id);
    }
    expect(duplicates).toEqual([]);
    expect(classes.size).toBe(35);
  });
});

describe("kiểm định công thức 4×4, 5×5 và 2×2", () => {
  it("parity PLL 4×4: giữ tâm và hai tầng đầu, đúng là parity, 22 case khác nhau", () => {
    const solved = nxn(4, "");
    const states = new Set<string>();
    for (const item of PLL_PARITY_CASES_SOURCE) {
      const scramble = fourByFourParityScrambleOf(item.algorithm);
      const state = nxn(4, scramble);
      expect(face(state, 4, 3), item.id).toBe(face(solved, 4, 3));
      for (const side of [1, 2, 4, 5]) expect(face(state, 4, side).slice(4), item.id).toBe(face(solved, 4, side).slice(4));
      expect(face(state, 4, 0), item.id).toBe(face(solved, 4, 0));
      expect(threeByThreeParity(reduceToThreeByThree(Uint8Array.from(state, c => "URFDLB".indexOf(c)))), item.id)
        .toEqual({ oll: false, pll: true });
      states.add(["", "U", "U2", "U'"].flatMap(a => ["", "U", "U2", "U'"].map(b => nxn(4, `${a} ${scramble} ${b}`.trim()))).sort()[0]!);
    }
    expect(states.size).toBe(PLL_PARITY_CASES_SOURCE.length);
  });

  it("parity OLL 4×4: giữ tâm và hai tầng đầu, lật đúng một cặp cạnh tầng trên", () => {
    const solved = nxn(4, "");
    for (const item of OLL_PARITY_CASES_SOURCE) {
      const state = nxn(4, fourByFourParityScrambleOf(item.algorithm));
      expect(face(state, 4, 3), item.id).toBe(face(solved, 4, 3));
      for (const side of [1, 2, 4, 5]) expect(face(state, 4, side).slice(4), item.id).toBe(face(solved, 4, side).slice(4));
      for (let f = 0; f < 6; f++) for (const i of [5, 6, 9, 10]) expect(state[f * 16 + i], item.id).toBe(solved[f * 16 + i]);
      const reduced = reduceToThreeByThree(Uint8Array.from(state, c => "URFDLB".indexOf(c)));
      expect(threeByThreeParity(reduced).oll, item.id).toBe(true);
    }
  });

  it("L2E 5×5: giữ tâm, chỉ còn tối đa hai cạnh chưa ghép, không trùng nhau", () => {
    const at = (f: number, row: number, col: number) => f * 25 + row * 5 + col;
    const top = (f: number) => [1, 2, 3].map(i => at(f, 0, i));
    const bottom = (f: number) => [1, 2, 3].map(i => at(f, 4, i));
    const left = (f: number) => [1, 2, 3].map(i => at(f, i, 0));
    const right = (f: number) => [1, 2, 3].map(i => at(f, i, 4));
    const [U, R, F, D, L, B] = [0, 1, 2, 3, 4, 5];
    const edges = [
      [bottom(U), top(F)], [right(U), top(R)], [top(U), top(B)], [left(U), top(L)],
      [top(D), bottom(F)], [right(D), bottom(R)], [bottom(D), bottom(B)], [left(D), bottom(L)],
      [right(F), left(R)], [left(F), right(L)], [right(B), left(L)], [left(B), right(R)],
    ];
    const solved = nxn(5, "");
    const centers = (state: string) => [0, 1, 2, 3, 4, 5].map(f => [6, 7, 8, 11, 12, 13, 16, 17, 18].map(i => state[f * 25 + i]).join(""));
    const states = new Set<string>();
    for (const item of FIVE_BY_FIVE_L2E_CASES) {
      const state = nxn(5, invertFiveByFiveL2EAlgorithm(item.algorithm));
      expect(centers(state), item.id).toEqual(centers(solved));
      const broken = edges.filter(edge => edge.some(side => new Set(side.map(i => state[i])).size > 1));
      expect(broken.length, item.id).toBeGreaterThan(0);
      expect(broken.length, item.id).toBeLessThanOrEqual(2);
      states.add(state);
    }
    expect(states.size).toBe(FIVE_BY_FIVE_L2E_CASES.length);
  });

  it("2×2: CLL, EG1, EG2 đúng nhóm hướng góc và đúng tầng đáy; PBL đúng Adj/Diag", () => {
    const opposite: Record<string, string> = { U: "D", D: "U", F: "B", B: "F", R: "L", L: "R" };
    const groups = new Map<string, Set<string>>();
    const wrong: string[] = [];
    for (const item of TWO_BY_TWO_CATALOG) {
      const state = ROTATIONS.map(rotation => nxn(2, `${inverse(item.algorithm)} ${rotation}`.trim()))
        .find(candidate => new Set(face(candidate, 2, 3)).size === 1)!;
      const bars = (row: number) => [1, 2, 4, 5].filter(f => face(state, 2, f)[row] === face(state, 2, f)[row + 1]).length;
      // Đáy: 4 thanh là đã đúng, 1 là đổi kề, 0 là đổi chéo.
      const bottomBars = { cll: 4, eg1: 1, eg2: 0 }[item.family as "cll" | "eg1" | "eg2"];
      if (item.family === "pbl") {
        if (bars(0) !== (item.group === "Adj" ? 1 : 0)) wrong.push(item.id);
        continue;
      }
      if (bars(2) !== bottomBars) wrong.push(item.id);
      const top = opposite[face(state, 2, 3)[0]!]!;
      const signature = ["", "y", "y2", "y'"]
        .map(y => [...applyNxnMoves(2, state, y)].map(sticker => (sticker === top ? "1" : "0")).join(""))
        .sort()[0]!;
      groups.set(item.group, (groups.get(item.group) ?? new Set()).add(signature));
    }
    expect(wrong).toEqual([]);
    expect([...groups.values()].map(signatures => signatures.size)).toEqual(Array(7).fill(1));
    expect(new Set([...groups.values()].map(signatures => [...signatures][0])).size).toBe(7);
  });
});

describe("kiểm định công thức trong bài học FTO", () => {
  it("mỗi vòng ba chỉ đổi đúng những mảnh bài học nói", async () => {
    const solved = (await puzzles.fto!.kpuzzle()).defaultPattern();
    const moved = (algorithm: string) =>
      Object.values(solved.applyAlg(algorithm).patternData)
        .map(orbit => orbit.pieces.filter((piece, i) => piece !== i || orbit.orientation[i]).length)
        .filter(Boolean)
        .sort();
    const found = Object.fromEntries(FTO_LESSONS.flatMap(lesson => lesson.algs ?? []).filter(item => item.name.endsWith("3-cycle")).map(({ name, alg }) => [name, moved(alg)]));
    expect(found).toEqual({ "Edge 3-cycle": [3], "Triple 3-cycle": [3, 6], "Triangle 3-cycle": [3] });
  });
});
