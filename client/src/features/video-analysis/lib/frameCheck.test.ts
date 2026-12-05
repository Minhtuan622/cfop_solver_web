import { describe, expect, it } from "vitest";
import { frameProblems, meanLuma, pickRecorderMime } from "./frameCheck";

describe("frame check", () => {
  it("averages luma", () => {
    expect(meanLuma([255, 255, 255, 255, 0, 0, 0, 255], 1)).toBeCloseTo(127.5, 1);
    expect(meanLuma([])).toBe(0);
  });
  it("flags dark, bright, low resolution and low fps", () => {
    expect(frameProblems({ width: 1920, height: 1080, frameRate: 60 }, 120)).toEqual([]);
    expect(frameProblems({ width: 1920, height: 1080, frameRate: 60 }, 20)).toEqual(["dark"]);
    expect(frameProblems({ width: 1920, height: 1080, frameRate: 60 }, 230)).toEqual(["bright"]);
    expect(frameProblems({ width: 640, height: 480, frameRate: 24 }, 120)).toEqual(["lowResolution", "lowFps"]);
    expect(frameProblems({}, null)).toEqual(["noSignal"]);
  });
  it("prefers vp9 webm", () => {
    expect(pickRecorderMime(m => m.startsWith("video/webm"))).toBe("video/webm;codecs=vp9");
    expect(pickRecorderMime(m => m === "video/mp4")).toBe("video/mp4");
    expect(pickRecorderMime(() => false)).toBeUndefined();
  });
});
