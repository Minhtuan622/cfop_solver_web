import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as wasm from "@solver-wasm/solver_wasm.js";
import { SQ1_SOLVED, applyTokens, canSlice, parseSquareOneAlg, turnLayers } from "@/lib/squareOneModel";
import { solveSquareOneState } from "./squareOneSolver";

beforeAll(() => {
  const file = path.resolve(import.meta.dirname, "../../../../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm");
  wasm.initSync({ module: readFileSync(file) });
});

// Đi ngẫu nhiên (có hạt giống) từ trạng thái đã giải, chỉ giữ lát cắt hợp lệ.
function walk(length: number, seed: number) {
  let value = seed >>> 0;
  const next = () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value >>> 8;
  };
  let state = SQ1_SOLVED.slice();
  let slices = 0;
  while (slices < length) {
    const top = next() % 12;
    const bottom = next() % 12;
    if (!canSlice(turnLayers(state, top, bottom))) continue;
    state = applyTokens(state, [{ top, bottom, slice: true }]);
    slices += 1;
  }
  return { state, equatorFlipped: length % 2 === 1 };
}

describe("square-one: bản Rust cho cùng lời giải với bản TypeScript", () => {
  it("trạng thái đã giải", () => {
    expect(wasm.squareOneSolve(Uint8Array.from(SQ1_SOLVED), false).phases).toEqual(solveSquareOneState(SQ1_SOLVED));
  });

  for (let seed = 1; seed <= 40; seed += 1) {
    it(`walk ${seed}`, () => {
      const { state, equatorFlipped } = walk(8 + (seed % 17), seed);
      const js = solveSquareOneState(state, { equatorFlipped });
      const native = wasm.squareOneSolve(Uint8Array.from(state), equatorFlipped).phases;
      expect(native).toEqual(js);
      const tokens = parseSquareOneAlg(native.flatMap(phase => phase.moves).join(" "));
      expect(applyTokens(state, tokens)).toEqual(SQ1_SOLVED);
    });
  }

  it("báo lỗi trạng thái sai bằng mã invalid_input", () => {
    const broken = SQ1_SOLVED.slice();
    [broken[1], broken[2]] = [broken[2], broken[1]];
    expect(() => wasm.squareOneSolve(Uint8Array.from(broken), false)).toThrow(
      expect.objectContaining({ code: "invalid_input", message: "corner" })
    );
  });
});
