import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as wasm from "@solver-wasm/solver_wasm.js";
import {
  MINX_MOVE_NAMES,
  setMinxNativeSearch,
  solveMinxPattern,
  type MinxMoveSource,
  type MinxNativeSearch,
  type MinxPattern,
} from "./megaminxSolver";

beforeAll(() => {
  const file = path.resolve(import.meta.dirname, "../../../../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm");
  wasm.initSync({ module: readFileSync(file) });
});

// Scramble cố định (kiểu WCA: R++/D-- rồi U) để hai bản giải cùng một trạng thái.
function scramble(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state >>> 8;
  };
  const lines: string[] = [];
  for (let line = 0; line < 7; line += 1) {
    const parts: string[] = [];
    for (let i = 0; i < 5; i += 1) parts.push(`R${next() % 2 ? "++" : "--"}`, `D${next() % 2 ? "++" : "--"}`);
    lines.push(`${parts.join(" ")} U${next() % 2 ? "" : "'"}`);
  }
  return lines.join(" ");
}

async function setup(text: string) {
  const [{ puzzles }, { Alg, Move }] = await Promise.all([import("cubing/puzzles"), import("cubing/alg")]);
  const kpuzzle = await puzzles.megaminx.kpuzzle();
  const pattern = kpuzzle.defaultPattern().applyAlg(new Alg(text)).patternData as unknown as MinxPattern;
  const moves = Object.fromEntries(
    MINX_MOVE_NAMES.map(name => [name, kpuzzle.moveToTransformation(new Move(name)).transformationData])
  );
  const source: MinxMoveSource = name => moves[name] as ReturnType<MinxMoveSource>;
  return { kpuzzle, Alg, pattern, source };
}

describe("megaminx: bản Rust cho cùng lời giải với bản TypeScript", () => {
  for (const seed of [1, 7, 42]) {
    it(`scramble ${seed}`, async () => {
      const text = scramble(seed);
      const { kpuzzle, Alg, pattern, source } = await setup(text);

      setMinxNativeSearch(null);
      const js = solveMinxPattern(pattern, source);

      setMinxNativeSearch(wasm.minxPlaceSearch as unknown as MinxNativeSearch);
      let native: ReturnType<typeof solveMinxPattern>;
      try {
        native = solveMinxPattern(pattern, source);
      } finally {
        setMinxNativeSearch(null);
      }

      expect(native).toEqual(js);

      const solution = [...native.rotation, ...native.phases.flatMap(phase => phase.moves)].join(" ");
      const done = kpuzzle.defaultPattern().applyAlg(new Alg(text)).applyAlg(new Alg(solution));
      expect(done.patternData.CORNERS).toEqual(kpuzzle.defaultPattern().patternData.CORNERS);
      expect(done.patternData.EDGES).toEqual(kpuzzle.defaultPattern().patternData.EDGES);
    }, 120_000);
  }
});
