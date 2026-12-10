import { describe, expect, it } from "vitest";
import type { SolverResult } from "@/lib/solverRuntime";
import { formatSolutionText } from "./solverPresentation";

const result = {
  trace: ["R", "U", "R'", "F"],
  phases: [
    { name: "cross", moves: ["R", "U"], algorithm: "R U" },
    { name: "f2l_1", moves: [], algorithm: "" },
    { name: "oll", moves: ["R'", "F"], algorithm: "R' F" },
  ],
} as unknown as SolverResult;

describe("formatSolutionText", () => {
  it("lists non-empty phases and the full move line", () => {
    const lines = formatSolutionText(result, "en", "x2").split("\n");
    expect(lines[0]).toBe("Setup rotation: x2");
    expect(lines).toHaveLength(4);
    expect(lines.at(-1)).toBe("Full solution (4): R U R' F");
  });
});
