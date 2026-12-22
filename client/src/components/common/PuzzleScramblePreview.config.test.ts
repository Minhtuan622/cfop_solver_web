import { applyFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { wcaLettersToStudio } from "@/lib/scrambleOrientation";
import { describe, expect, it } from "vitest";
import { previewNeedsExternal3DModule, puzzleScramblePreviewConfig, scramblePreviewSetup } from "./PuzzleScramblePreview";

describe("puzzleScramblePreviewConfig", () => {
  it("builds a static scrambled preview config for each supported puzzle", () => {
    expect(puzzleScramblePreviewConfig("222", "R U R'")).toMatchObject({ puzzle: "2x2x2", experimentalSetupAlg: "R U R'", alg: "", visualization: "3D", controlPanel: "none" });
    expect(puzzleScramblePreviewConfig("pyram", "R U' L")).toMatchObject({ puzzle: "pyraminx", experimentalSetupAlg: "R U' L", alg: "", visualization: "3D", controlPanel: "none" });
    expect(puzzleScramblePreviewConfig("skewb", "R U' B")).toMatchObject({ puzzle: "skewb", experimentalSetupAlg: "R U' B", visualization: "3D" });
    expect(puzzleScramblePreviewConfig("minx", "R++ D--")).toMatchObject({ puzzle: "megaminx", experimentalSetupAlg: "R++ D--", alg: "", visualization: "3D", controlPanel: "none" });
    expect(puzzleScramblePreviewConfig("fto", "U R BR'" )).toMatchObject({ puzzle: "fto", experimentalSetupAlg: "U R BR'", alg: "", visualization: "3D", controlPanel: "none" });
    expect(puzzleScramblePreviewConfig("sq1", "(1, 0) / (3, -2) /")).toMatchObject({ puzzle: "square1", experimentalSetupAlg: "(1, 0) / (3, -2) /", visualization: "3D" });
    expect(puzzleScramblePreviewConfig("clock", "UR3+ DR2+ y2")).toMatchObject({ puzzle: "clock", experimentalSetupAlg: "UR3+ DR2+ y2", visualization: "2D" });
    expect(puzzleScramblePreviewConfig("444", "Rw U2")).toMatchObject({ puzzle: "4x4x4", experimentalSetupAlg: "Rw U2", visualization: "3D" });
    expect(puzzleScramblePreviewConfig("777", "3Rw U2")).toMatchObject({ puzzle: "7x7x7", experimentalSetupAlg: "3Rw U2", visualization: "3D" });
    expect(puzzleScramblePreviewConfig("333", "R U")).toMatchObject({ puzzle: "3x3x3", experimentalSetupAlg: "R U", alg: "", visualization: "3D", controlPanel: "none" });
    expect(puzzleScramblePreviewConfig("333oh", "R U")).toMatchObject({ puzzle: "3x3x3", experimentalSetupAlg: "R U" });
    expect(puzzleScramblePreviewConfig("333bf", "R U")).toMatchObject({ puzzle: "3x3x3", experimentalSetupAlg: "R U" });
    expect(puzzleScramblePreviewConfig("333fm", "R U")).toMatchObject({ puzzle: "3x3x3", experimentalSetupAlg: "R U" });
    expect(puzzleScramblePreviewConfig("333mbf", "R U")).toMatchObject({ puzzle: "3x3x3", experimentalSetupAlg: "R U" });
  });

  it("routes every preview through the external Cubing chunk", () => {
    expect(previewNeedsExternal3DModule("333")).toBe(true);
    expect(previewNeedsExternal3DModule("222")).toBe(true);
    expect(previewNeedsExternal3DModule("444")).toBe(true);
    expect(previewNeedsExternal3DModule("sq1")).toBe(true);
    expect(previewNeedsExternal3DModule("clock")).toBe(true);
  });
});

const CENTER_F = 2 * 9 + 4;
const CENTER_D = 3 * 9 + 4;

describe("scramblePreviewSetup", () => {
  it("khung WCA (xem lại lượt giải của người khác) dựng đúng scramble và bỏ qua màu cross đang chọn", () => {
    for (const eventId of ["333", "333oh"] as const)
      for (const crossColor of ["U", "R", "F", "D", "L", "B"] as const)
        expect(scramblePreviewSetup(eventId, "R U F'", crossColor, true)).toEqual({ setup: "R U F'", nativeColors: true });
  });

  it("đang scramble thì luôn U trắng F xanh, không phụ thuộc màu cross", () => {
    for (const eventId of ["333", "333oh", "333fm", "444"] as const)
      for (const crossColor of ["U", "R", "F", "D", "L", "B"] as const)
        expect(scramblePreviewSetup(eventId, "R U F'", crossColor)).toEqual({ setup: "R U F'", nativeColors: true });
  });

  it.each(["U", "R", "F", "D", "L", "B"] as const)(
    "bắt đầu giải thì xoay màu cross %s xuống mặt D",
    crossColor => {
      const { setup, nativeColors } = scramblePreviewSetup("333", "R U F'", crossColor, false, true);
      expect(nativeColors).toBe(true);
      // Tâm mặt D sau khi xoay phải là màu cross (đổi chữ WCA sang chữ màu của app).
      const shown = wcaLettersToStudio(applyFastMoves(SOLVED_FAST_STATE, setup));
      expect(shown[CENTER_D]).toBe(crossColor);
      if (crossColor === "D" || crossColor === "U") expect(shown[CENTER_F]).toBe("F");
    }
  );
});
