import { describe, expect, it } from "vitest";
import { summarizeRecognition } from "./recognitionSummary";

const peers = [
  { F2L: 600, OLL: 500, PLL: 700 },
  { F2L: 700, OLL: 600, PLL: 800 },
  { F2L: 650, OLL: 550, PLL: 750 },
];

describe("summarizeRecognition", () => {
  it("flags only phases clearly slower than the player's own average", () => {
    const rows = summarizeRecognition({ F2L: 640, OLL: 1100, PLL: 790 }, peers);
    expect(rows.map(row => [row.phase, row.slow])).toEqual([
      ["F2L", false],
      ["OLL", true],
      ["PLL", false],
    ]);
    expect(rows[0].averageMs).toBeCloseTo(650);
  });

  it("does not flag small gaps even when the ratio is large", () => {
    const quick = [{ OLL: 100 }, { OLL: 100 }, { OLL: 100 }];
    expect(summarizeRecognition({ OLL: 200 }, quick)[0].slow).toBe(false);
  });

  it("gives no average until there are enough other solves", () => {
    const rows = summarizeRecognition({ OLL: 900 }, peers.slice(0, 2));
    expect(rows).toEqual([{ phase: "OLL", ms: 900, averageMs: null, slow: false }]);
  });

  it("skips phases the solve never reached", () => {
    expect(summarizeRecognition({ PLL: 500 }, peers).map(row => row.phase)).toEqual(["PLL"]);
  });
});
