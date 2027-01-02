import { describe, expect, it, vi } from "vitest";
import { scrambledState } from "@/lib/scrambleOrientation";
import { compareWithSolver } from "./solverComparison";

const solve = vi.fn((..._args: unknown[]) => Promise.resolve({ phases: [] }));
vi.mock("@/lib/solverRuntime", () => ({ solveInBrowser: (...args: unknown[]) => solve(...args) }));

describe("compareWithSolver", () => {
  // Mặt cross đọc theo thế WCA (U trắng, F xanh) → mã màu của web (U vàng, D trắng, R cam, L đỏ).
  it.each([
    ["U", "D"], ["D", "U"], ["R", "L"], ["L", "R"], ["F", "F"], ["B", "B"],
  ])("giải cùng màu cross với lượt giải: mặt %s", async (face, color) => {
    await compareWithSolver("R U F'", face);
    expect(solve).toHaveBeenLastCalledWith("state", scrambledState("R U F'"), color, "cross", {}, "oll_pll");
  });
});
