import { z } from "zod";
import { findLabelProblems, MOVE_TOKEN_PATTERN, solveStartState, videoLabelSchema, type VideoLabel } from "../../client/src/features/video-analysis/lib/reconstruction";

const alias = z.string().regex(/^[a-z0-9][a-z0-9-]{0,47}$/);
const localWebm = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.webm$/);
const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
const frame = z.number().int().nonnegative();
const inspection = z.string().regex(/^(?:[xyz](?:2|')?(?: [xyz](?:2|')?)*)?$/);
export const recordingManifestSchema = z.object({
  version: z.literal(1),
  mode: z.enum(["recorded", "fixture"]),
  kit: alias,
  clips: z.array(z.object({
    id: alias, kitId: alias, file: localWebm, participant: alias, device: alias,
    split: z.enum(["development", "holdout"]), consent: z.boolean(),
  }).strict()).min(1),
}).strict();
export type RecordingManifest = z.infer<typeof recordingManifestSchema>;
export type RecordingClip = RecordingManifest["clips"][number];

export const annotationSchema = z.object({
  version: z.literal(1), clipId: alias, videoSha256: sha256, annotator: alias,
  method: z.enum(["independent-frame-review", "fixture"]),
  reviewedWithoutPrediction: z.boolean(),
  scramble: z.string().trim().min(1).max(400), inspection,
  moves: z.array(z.object({ move: z.string().regex(MOVE_TOKEN_PATTERN), startFrame: frame, endFrame: frame }).strict()).min(1).max(400),
  phases: z.array(z.object({ name: z.string().regex(/^[a-zA-Z0-9_-]{1,32}$/), from: frame, to: frame }).strict()),
}).strict();
export type RecordingAnnotation = z.infer<typeof annotationSchema>;
export type FrozenCase = { id: string; scramble: string; inspection: string };
export type ProbedVideo = {
  sha256: string;
  width: number;
  height: number;
  fps: number;
  durationMs: number;
  /** Presentation timestamps in milliseconds, zero-based, from the exact clip. */
  frameTimesMs: number[];
};

/** Match recon's uniform index/fps sampling. Two milliseconds allows rounded WebM PTS;
 * small duration padding is OK only if the decoder frame count is unchanged. */
export function matchesDecoderTimeline({ fps, durationMs, frameTimesMs }: Pick<ProbedVideo, "fps" | "durationMs" | "frameTimesMs">): boolean {
  return Number.isFinite(fps) && fps > 0 && Number.isFinite(durationMs) && durationMs > 0 && frameTimesMs.length >= 2 &&
    Math.round(durationMs * fps / 1000) === frameTimesMs.length && frameTimesMs[0] === 0 &&
    frameTimesMs.every((time, index) => Number.isFinite(time) && time <= durationMs && Math.abs(time - index * 1000 / fps) <= 2);
}


/** Holdout leakage is blocked by both pseudonymous participant and device. */
export function validateManifest(manifest: RecordingManifest) {
  const ids = new Set<string>(), files = new Set<string>();
  const participantSplits = new Map<string, RecordingClip["split"]>();
  const deviceSplits = new Map<string, RecordingClip["split"]>();
  for (const clip of manifest.clips) {
    if (ids.has(clip.id) || files.has(clip.file)) throw new Error(`Duplicate clip id or filename: ${clip.id}`);
    ids.add(clip.id); files.add(clip.file);
    if (manifest.mode === "recorded" && !clip.consent) throw new Error(`${clip.id}: consent declaration required`);
    for (const [key, splits] of [[clip.participant, participantSplits], [clip.device, deviceSplits]] as const) {
      if (splits.has(key) && splits.get(key) !== clip.split) throw new Error(`${clip.id}: holdout leakage (participant/device ${key})`);
      splits.set(key, clip.split);
    }
  }
}

/** Use actual frame boundaries, not guessed fps-based timestamps. Reject
 * ambiguous overlapping or point-only moves; annotators resolve conflicts. */
function labelFromAnnotation(clip: RecordingClip, mode: RecordingManifest["mode"], kit: FrozenCase, video: ProbedVideo, annotation: RecordingAnnotation): VideoLabel {
  if (annotation.clipId !== clip.id || annotation.videoSha256 !== video.sha256) throw new Error(`${clip.id}: annotation does not match exact clip id/hash`);
  if (mode === "recorded" && (annotation.method !== "independent-frame-review" || !annotation.reviewedWithoutPrediction)) throw new Error(`${clip.id}: independent review declaration required`);
  if (mode === "fixture" && annotation.method !== "fixture") throw new Error(`${clip.id}: fixture annotation must be explicitly marked fixture`);
  if (solveStartState(annotation.scramble, "") !== solveStartState(kit.scramble, "")) throw new Error(`${clip.id}: observed scramble does not match frozen kit scramble`);
  let previousEnd = 0;
  const moves = annotation.moves.map((move, index) => {
    if (move.startFrame < previousEnd || move.endFrame <= move.startFrame || move.endFrame >= video.frameTimesMs.length) throw new Error(`${clip.id}: invalid or overlapping frame interval at move ${index + 1}`);
    previousEnd = move.endFrame;
    return { move: move.move, startMs: video.frameTimesMs[move.startFrame], endMs: video.frameTimesMs[move.endFrame] };
  });
  if (annotation.phases.some(phase => phase.to <= phase.from || phase.to > moves.length)) throw new Error(`${clip.id}: invalid phase range`);
  const label = videoLabelSchema.parse({
    version: 1, id: clip.id, source: mode === "recorded" ? "recorded" : "synthetic",
    scramble: kit.scramble, inspection: annotation.inspection, moves, phases: annotation.phases,
    video: { file: `${clip.id}.webm`, width: video.width, height: video.height, fps: video.fps, durationMs: video.durationMs },
  });
  const problems = findLabelProblems(label);
  if (problems.length) throw new Error(`${clip.id}: annotation is not a valid reconstruction (${problems.map(problem => problem.kind).join(", ")})`);
  return label;
}

/** Agreement is exact in notation, not equivalent after algebraic cancellation:
 * a rotation or repeated move matters for real execution/ETM. No solver or
 * recognition output is used as truth. A is the reference timeline, B verifies
 * every boundary to within one frame, rather than averaging guessed timestamps. */
export function validateGroundTruth(clip: RecordingClip, mode: RecordingManifest["mode"], kit: FrozenCase, video: ProbedVideo, a: RecordingAnnotation, b: RecordingAnnotation) {
  if (clip.kitId !== kit.id) throw new Error(`${clip.id}: wrong frozen kit case`);
  if (mode === "recorded" && !clip.consent) throw new Error(`${clip.id}: consent declaration required`);
  if (a.annotator === b.annotator) throw new Error(`${clip.id}: two distinct annotators required`);
  const label = labelFromAnnotation(clip, mode, kit, video, a);
  const second = labelFromAnnotation(clip, mode, kit, video, b);
  if (solveStartState(kit.scramble, label.inspection) !== solveStartState(kit.scramble, second.inspection)) throw new Error(`${clip.id}: reviewers disagree on starting orientation`);
  if (a.moves.length !== b.moves.length) throw new Error(`${clip.id}: reviewers disagree on move count`);
  let maxBoundaryDeltaFrames = 0;
  let maxBoundaryDeltaMs = 0;
  for (const [index, left] of a.moves.entries()) {
    const right = b.moves[index];
    if (left.move !== right.move) throw new Error(`${clip.id}: reviewers disagree on move ${index + 1}`);
    const frameDelta = Math.max(Math.abs(left.startFrame - right.startFrame), Math.abs(left.endFrame - right.endFrame));
    if (frameDelta > 1) throw new Error(`${clip.id}: reviewers disagree on timing at move ${index + 1} (>1 frame)`);
    maxBoundaryDeltaFrames = Math.max(maxBoundaryDeltaFrames, frameDelta);
    maxBoundaryDeltaMs = Math.max(maxBoundaryDeltaMs, Math.abs(video.frameTimesMs[left.startFrame] - video.frameTimesMs[right.startFrame]), Math.abs(video.frameTimesMs[left.endFrame] - video.frameTimesMs[right.endFrame]));
  }
  if (JSON.stringify(a.phases) !== JSON.stringify(b.phases)) throw new Error(`${clip.id}: reviewers disagree on phase ranges`);
  return {
    label,
    agreement: { maxBoundaryDeltaFrames, maxBoundaryDeltaMs, phaseCoverage: label.phases.length > 0,
      inspectionDiffersFromKit: solveStartState(kit.scramble, label.inspection) !== solveStartState(kit.scramble, kit.inspection) },
  };
}
