import { describe, expect, it } from "vitest";
import { bldExecutionMoves, type BldRuntimeCatalogs } from "./bldExecution";

const catalogs = { edge: { CGH: "U S' U'", CNQ: "bad token!" }, corner: { ARE: "R U R'" } } as unknown as BldRuntimeCatalogs;
const analysis = { edges: { execution_keys: ["CGH", "CNQ"] }, corners: { execution_keys: ["ARE", "AIG"] } };

describe("bldExecutionMoves", () => {
  it("joins playable algorithms, edges first, and skips missing or unplayable ones", () => {
    expect(bldExecutionMoves(analysis, catalogs, { preferredAlgorithms: {} })).toEqual(["U", "S'", "U'", "R", "U", "R'"]);
  });

  it("prefers the personal algorithm", () => {
    const profile = { preferredAlgorithms: { "edge:CGH": { algorithm: "F2" } } };
    expect(bldExecutionMoves(analysis, catalogs, profile).slice(0, 1)).toEqual(["F2"]);
  });

  it("returns nothing while the catalog is loading", () => {
    expect(bldExecutionMoves(analysis, null, { preferredAlgorithms: {} })).toEqual([]);
  });
});
