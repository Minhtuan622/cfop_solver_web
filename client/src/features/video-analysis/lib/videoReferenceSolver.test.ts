import { beforeEach, expect, it, vi } from "vitest";
import { applyFastMoves } from "@/lib/fastCube";
import { prepareVideoReference } from "./videoReferenceComparison";
import { solveVideoReference } from "./videoReferenceSolver";
import type { SolverResult } from "@/lib/solverRuntime";

const { solve, dispose } = vi.hoisted(() => ({ solve: vi.fn(), dispose: vi.fn() }));
vi.mock("@/lib/solverEngine", () => ({ WasmSolverEngine: class { solve = solve; dispose = dispose; } }));
const input = prepareVideoReference("R U", "", ["U'", "R'"]);
const response = { initial_state: input.initialState, final_state: applyFastMoves(input.initialState, "U' R'"), phases: [{ moves: ["U'", "R'"] }] } as SolverResult;
beforeEach(() => { solve.mockReset(); dispose.mockReset(); });

it("uses fixed bounded reference options and releases the owned worker on success and failure", async () => {
  solve.mockResolvedValueOnce(response);
  await expect(solveVideoReference(input, new AbortController().signal)).resolves.toMatchObject({ reference: { counts: { etm: 2, stm: 2 } } });
  expect(solve).toHaveBeenCalledWith(expect.objectContaining({ value: input.initialState, kind: "state", crossColor: "D", opening: "cross", lastLayer: "oll_pll", directNodeBudget: 5000 }));
  expect(dispose).toHaveBeenCalledTimes(1);
  solve.mockRejectedValueOnce(new Error("timeout"));
  await expect(solveVideoReference(input, new AbortController().signal)).rejects.toThrow("timeout");
  expect(dispose).toHaveBeenCalledTimes(2);
});

it("does not start when aborted and disposes immediately if aborted during a pending calculation", async () => {
  const controller = new AbortController();
  controller.abort();
  await expect(solveVideoReference(input, controller.signal)).rejects.toThrow("Cancelled");
  expect(solve).not.toHaveBeenCalled();
  const active = new AbortController();
  let finish!: (value: SolverResult) => void;
  solve.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const promise = solveVideoReference(input, active.signal);
  active.abort();
  expect(dispose).toHaveBeenCalledTimes(1);
  finish(response);
  await expect(promise).rejects.toThrow("Cancelled");
  expect(dispose).toHaveBeenCalledTimes(2);
});
