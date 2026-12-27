import { describe, expect, it, vi } from "vitest";
import { handleWasmRequest, type SolverWasmModule } from "./wasmSolverCore";
import { SOLVER_NODE_BUDGET, SOLVER_TIME_BUDGET_SEC } from "./solverBudget";

describe("optional F2L slot order transport", () => {
  it("keeps default omitted and passes one explicit fixed-order call with same budgets and cancellation", () => {
    const solve = vi.fn((_state: string, _options?: Record<string, unknown> | null, progress?: ((stage: string, nodes: number) => boolean) | null) => { expect(progress?.("F2L", 10)).toBe(false); return {}; });
    const wasm: SolverWasmModule = { solve, scrambleToStickers: vi.fn(), analyzeBld: vi.fn(), crossLengths: vi.fn(() => []), warmUp: vi.fn() };
    const base = { id: 1, command: "solve" as const, kind: "state", value: "state", crossColor: "B", opening: "xxcross", lastLayer: "zbll", openingDepth: 7, openingFindResult: true, directNodeBudget: 1234, preferredSlot: "FR", excludedSlots: ["BR"] };
    handleWasmRequest(wasm, base, vi.fn(), () => true);
    const options = solve.mock.calls[0]![1]!;
    expect(options).not.toHaveProperty("f2lSlotOrder");
    const f2lSlotOrder = ["FL", "FR", "BL", "BR"];
    handleWasmRequest(wasm, { ...base, id: 2, f2lSlotOrder }, vi.fn(), () => true);
    expect(solve).toHaveBeenCalledTimes(2);
    expect(solve.mock.calls[1]![1]).toEqual({ ...options, f2lSlotOrder });
    expect(options.timeBudgetSec).toBe(SOLVER_TIME_BUDGET_SEC);
    expect(options.nodeBudget).toBe(SOLVER_NODE_BUDGET);
  });
});
