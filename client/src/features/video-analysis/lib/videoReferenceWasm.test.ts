import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import * as wasm from "@solver-wasm/solver_wasm.js";
import { parseFastMoves } from "@/lib/fastCube";
import { handleWasmRequest } from "@/lib/wasmSolverCore";
import type { SolverResult } from "@/lib/solverRuntime";
import { compareVideoReference, prepareVideoReference } from "./videoReferenceComparison";

it("replays actual WASM reference from the identical held start of a planned kit fixture (not real footage)", () => {
  const root = path.resolve(import.meta.dirname, "../../../../..");
  wasm.initSync({ module: readFileSync(path.join(root, "packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm")) });
  const kit = JSON.parse(readFileSync(path.join(root, "scripts/video-analysis/kits/kit-v1.json"), "utf8")) as {
    items: Array<{ scramble: string; inspection: string; phases: Array<{ moves: string }> }>;
  };
  const item = kit.items[0];
  const planned = item.phases.flatMap(phase => parseFastMoves(phase.moves));
  // The known script plus trailing rotation is a synthetic test sequence only.
  const input = prepareVideoReference(item.scramble, item.inspection, [...planned, "x"]);
  const reply = handleWasmRequest(wasm, { id: 1, command: "solve", kind: "state", value: input.initialState, crossColor: "D", opening: "cross", lastLayer: "oll_pll", openingDepth: 8, openingFindResult: false, directNodeBudget: 5000, excludedSlots: [] }, () => {});
  if (!("ok" in reply) || !reply.ok || !reply.output) throw new Error("WASM reference failed for the frozen fixture");
  const result = JSON.parse(reply.output) as SolverResult;
  expect(result.initial_state).toBe(input.initialState);
  const compared = compareVideoReference(input, result);
  expect(compared.actual.counts.etm).toBe(planned.length + 1);
  expect(compared.actual.milestones.Solved).toBe(planned.length);
  expect(compared.reference.milestones.Cross).toBeLessThan(compared.reference.milestones.F2L);
  expect(compared.reference.milestones.F2L).toBeLessThan(compared.reference.milestones.OLL);
  expect(compared.reference.milestones.OLL).toBeLessThanOrEqual(compared.reference.milestones.Solved);
  expect(compared.reference.disrupted.Cross).toBe(true); // valid algorithms can disturb the layer during later turns
}, 30_000);
