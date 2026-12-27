import { describe, expect, it } from "vitest";
import { annotationSchema, matchesDecoderTimeline, recordingManifestSchema, validateGroundTruth, validateManifest, type FrozenCase, type ProbedVideo, type RecordingAnnotation, type RecordingClip } from "../scripts/video-analysis/groundTruthValidation.mts";

const clip: RecordingClip = { id: "real-01", kitId: "kit-01", file: "clip.webm", participant: "p01", device: "d01", split: "holdout", consent: true };
const kit: FrozenCase = { id: "kit-01", scramble: "R U", inspection: "z2" };
const video: ProbedVideo = { sha256: "a".repeat(64), width: 640, height: 480, fps: 30, durationMs: 2000, frameTimesMs: Array.from({ length: 60 }, (_, index) => Math.round(index * 1000 / 30)) };
const a: RecordingAnnotation = { version: 1, clipId: clip.id, videoSha256: video.sha256, annotator: "reviewer-a", method: "independent-frame-review", reviewedWithoutPrediction: true, scramble: kit.scramble, inspection: "", moves: [
  { move: "U'", startFrame: 4, endFrame: 8 }, { move: "R'", startFrame: 12, endFrame: 20 }, { move: "x", startFrame: 22, endFrame: 25 },
], phases: [] };
const b: RecordingAnnotation = { ...a, annotator: "reviewer-b", moves: a.moves.map(move => ({ ...move, startFrame: move.startFrame + 1, endFrame: move.endFrame + 1 })) };
const validate = (left = a, right = b) => validateGroundTruth(clip, "recorded", kit, video, left, right);

describe("independent local video annotation validation", () => {
  it("uses observed raw notation, actual frame timestamps and orientation, not kit solution or orientation guesses", () => {
    const { label, agreement } = validate();
    expect(label.source).toBe("recorded");
    expect(label.inspection).toBe(""); // both observers saw the different starting orientation
    expect(label.moves).toEqual(a.moves.map(move => ({ move: move.move, startMs: video.frameTimesMs[move.startFrame], endMs: video.frameTimesMs[move.endFrame] })));
    expect(agreement).toMatchObject({ maxBoundaryDeltaFrames: 1, phaseCoverage: false, inspectionDiffersFromKit: true });
    expect(agreement.maxBoundaryDeltaMs).toBeLessThanOrEqual(34);
  });

  it("accepts equivalent orientation spelling but not disagreements about actual rotation moves", () => {
    expect(validate(a, { ...b, inspection: "x x'" }).label.inspection).toBe("");
    expect(() => validate(a, { ...b, moves: b.moves.map((move, index) => index === 2 ? { ...move, move: "y" } : move) })).toThrow(/disagree on move 3/);
  });

  it("requires two independent reviewers and exact file identity", () => {
    expect(() => validate(a, { ...b, annotator: a.annotator })).toThrow(/distinct annotators/);
    expect(() => validate(a, { ...b, reviewedWithoutPrediction: false })).toThrow(/independent review declaration/);
    expect(() => validate(a, { ...b, method: "fixture" })).toThrow(/independent review declaration/);
    expect(() => validate(a, { ...b, videoSha256: "b".repeat(64) })).toThrow(/exact clip id\/hash/);
    expect(annotationSchema.safeParse({ ...a, producer: "engine" }).success).toBe(false);
  });

  it("rejects wrong scramble, wrong solution, and disagreement about independently observed starting orientation", () => {
    expect(() => validate(a, { ...b, scramble: "F U" })).toThrow(/does not match frozen kit scramble/);
    expect(() => validate(a, { ...b, moves: b.moves.slice(0, 1) })).toThrow(/not a valid reconstruction/);
    const rotated = { ...b, inspection: "z2", moves: b.moves.map((move, index) => ({ ...move, move: ["D'", "L'", "x"][index] })) };
    expect(() => validate(a, rotated)).toThrow(/starting orientation/);
  });

  it("rejects inaccurate, missing, overlapping and out-of-range intervals", () => {
    expect(() => validate(a, { ...b, moves: b.moves.map(move => ({ ...move, startFrame: move.startFrame + 1, endFrame: move.endFrame + 1 })) })).toThrow(/>1 frame/);
    expect(() => validate(a, { ...b, moves: b.moves.map((move, index) => index === 1 ? { ...move, startFrame: 2 } : move) })).toThrow(/overlapping/);
    expect(() => validate(a, { ...b, moves: b.moves.map((move, index) => index === 1 ? { ...move, endFrame: move.startFrame } : move) })).toThrow(/invalid or overlapping/);
    expect(() => validate(a, { ...b, moves: b.moves.map((move, index) => index === 2 ? { ...move, endFrame: 60 } : move) })).toThrow(/invalid or overlapping/);
    expect(annotationSchema.safeParse({ ...a, moves: [{ move: "R", startFrame: 1 }] }).success).toBe(false);
  });

  it("only includes phase labels when both reviewers agree on a contiguous partition", () => {
    const phases = [{ name: "cross", from: 0, to: 1 }, { name: "pll", from: 1, to: 3 }];
    expect(validate({ ...a, phases }, { ...b, phases }).agreement.phaseCoverage).toBe(true);
    expect(() => validate({ ...a, phases }, b)).toThrow(/phase ranges/);
    expect(() => validate({ ...a, phases: [{ name: "pll", from: 1, to: 3 }] }, b)).toThrow(/phases/);
  });

  it("never labels explicit fixture annotations as recorded footage", () => {
    const result = validateGroundTruth(clip, "fixture", kit, video, { ...a, method: "fixture" }, { ...b, method: "fixture" });
    expect(result.label.source).toBe("synthetic");
    expect(() => validateGroundTruth(clip, "fixture", kit, video, a, b)).toThrow(/explicitly marked fixture/);
  });
});

describe("privacy and holdout manifest", () => {
  const manifest = { version: 1 as const, mode: "recorded" as const, kit: "kit-v1", clips: [clip] };
  it("requires consent and local filenames, not remote URLs or traversal", () => {
    expect(() => validateManifest({ ...manifest, clips: [{ ...clip, consent: false }] })).toThrow(/consent/);
    for (const file of ["../clip.webm", "https://example.test/clip.webm", "/tmp/clip.webm"]) expect(recordingManifestSchema.safeParse({ ...manifest, clips: [{ ...clip, file }] }).success).toBe(false);
  });
  it("rejects duplicate clips and cross-split participant/device reuse", () => {
    expect(() => validateManifest({ ...manifest, clips: [clip, clip] })).toThrow(/Duplicate/);
    const other = { ...clip, id: "other", file: "other.webm", split: "development" as const };
    expect(() => validateManifest({ ...manifest, clips: [clip, { ...other, device: "d02" }] })).toThrow(/holdout leakage/);
    expect(() => validateManifest({ ...manifest, clips: [clip, { ...other, participant: "p02" }] })).toThrow(/holdout leakage/);
    expect(() => validateManifest({ ...manifest, clips: [clip, { ...other, participant: "p02", device: "d02" }] })).not.toThrow();
  });
});


it("rejects container tails and cumulative frame drift that the uniform decoder cannot sample", () => {
  expect(matchesDecoderTimeline(video)).toBe(true);
  expect(matchesDecoderTimeline({ ...video, durationMs: 2015 })).toBe(true);
  expect(matchesDecoderTimeline({ ...video, durationMs: 2017 })).toBe(false);
  expect(matchesDecoderTimeline({ ...video, durationMs: 10000 })).toBe(false);
  expect(matchesDecoderTimeline({ ...video, frameTimesMs: Array.from({ length: 60 }, (_, i) => Math.round(i * 33.5)) })).toBe(false);
  expect(matchesDecoderTimeline({ fps: 30, durationMs: 15533.333, frameTimesMs: Array.from({ length: 466 }, (_, i) => Math.round(i * 1000 / 30)) })).toBe(true);
});
