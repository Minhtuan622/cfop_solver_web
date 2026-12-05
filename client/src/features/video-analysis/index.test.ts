import { describe, expect, it } from "vitest";
import * as videoAnalysis from "./index";

describe("video-analysis feature public boundary", () => {
  it("exports the shared format, scoring and test-data helpers through the barrel", () => {
    for (const name of [
      "alignMoveSequences",
      "checkReconstruction",
      "createRecordedLabel",
      "createSyntheticLabel",
      "layerTurnFor",
      "muxWebm",
      "renderRecordingKit",
      "scoreReconstruction",
      "summarizeScores",
    ] as const)
      expect(typeof videoAnalysis[name]).toBe("function");
    expect(videoAnalysis.RECOGNITION_GATE).toEqual({ accuracy: 0.9, flagRecall: 0.8 });
  });

  it("keeps the 3D renderer out of the barrel so importing it never pulls in Three.js", () => {
    expect(Object.keys(videoAnalysis)).not.toContain("renderSyntheticVideo");
  });
});
