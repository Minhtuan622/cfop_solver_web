import { createHash } from "node:crypto";
import { createReadStream, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync, copyFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { parseArgs } from "node:util";
import { annotationSchema, matchesDecoderTimeline, recordingManifestSchema, validateGroundTruth, validateManifest, type FrozenCase, type ProbedVideo, type RecordingClip } from "./groundTruthValidation.mts";
import { ROOT } from "./node-solver.mts";
import { sha256Bytes } from "./frozenSplit.mts";

const HELP = `Prepare and validate local, independently annotated footage. Requires ffprobe (FFmpeg).

  node --import tsx scripts/video-analysis/ground-truth.mts --manifest tmp/recordings/manifest.json --prepare
  node --import tsx scripts/video-analysis/ground-truth.mts --manifest tmp/recordings/manifest.json --out tmp/recordings/frozen

--prepare writes frame timestamps and blank reviewer templates next to the manifest, never overwriting annotations.
--out must be a new directory; validates every clip first, then stages benchmark labels and local WebM clips per split.
No recognition, solver, network, or upload. Recorded mode requires independent human review and consent declarations;
fixture mode is explicitly synthetic and never evidence of real recording accuracy.`;
const { values } = parseArgs({ options: { manifest: { type: "string" }, prepare: { type: "boolean", default: false }, out: { type: "string" }, help: { type: "boolean", default: false } } });
if (values.help) { console.log(HELP); process.exit(0); }
if (!values.manifest || (values.prepare ? values.out !== undefined : !values.out)) throw new Error(HELP);

const json = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));
const hashedJson = (file: string) => {
  const bytes = readFileSync(file);
  return { data: JSON.parse(bytes.toString("utf8")) as unknown, sha256: createHash("sha256").update(bytes).digest("hex") };
};
const writeJsonNew = (file: string, value: unknown) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, { flag: "wx" });
async function hash(file: string): Promise<string> {
  const digest = createHash("sha256");
  for await (const chunk of createReadStream(file)) digest.update(chunk);
  return digest.digest("hex");
}
/** Keep footage/annotations out of tracked source paths by default. */
function privateDir(dir: string) {
  const relative = path.relative(ROOT, dir);
  if (relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative) && !["tmp", "temp"].includes(relative.split(path.sep)[0]))) {
    throw new Error("Use an ignored tmp/ or temp/ directory, or a private directory outside the repository");
  }
}
function ordinaryFile(file: string) {
  if (!lstatSync(file).isFile()) throw new Error(`Expected a local regular file (not a symlink): ${path.basename(file)}`);
  return file;
}

async function probeVideo(file: string): Promise<ProbedVideo> {
  ordinaryFile(file);
  const beforeHash = await hash(file);
  const result = spawnSync("ffprobe", ["-v", "error", "-protocol_whitelist", "file,pipe", "-f", "matroska", "-select_streams", "v:0", "-show_frames", "-show_entries", "stream=width,height,codec_name,avg_frame_rate,r_frame_rate:format=format_name,duration:frame=best_effort_timestamp_time", "-of", "json", file], { encoding: "utf8", timeout: 45_000, maxBuffer: 16 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`ffprobe failed for ${path.basename(file)}; install FFmpeg locally and use a decodable WebM clip`);
  const data = JSON.parse(result.stdout) as { streams?: Array<{ width: number; height: number; codec_name: string; avg_frame_rate: string; r_frame_rate: string }>; format?: { format_name: string; duration: string }; frames?: Array<{ best_effort_timestamp_time?: string }> };
  const stream = data.streams?.[0];
  if (!stream || !data.format?.format_name.includes("webm") || !["vp8", "vp9"].includes(stream.codec_name)) throw new Error(`${path.basename(file)}: local VP8/VP9 WebM required`);
  const rate = (text: string) => { const [num, den = 1] = text.split("/").map(Number); return num / den; };
  const fps = rate(stream.avg_frame_rate) || rate(stream.r_frame_rate);
  const durationMs = Number(data.format.duration) * 1000;
  const frameTimesMs = (data.frames ?? []).map(item => Math.round(Number(item.best_effort_timestamp_time) * 1000));
  if (!Number.isFinite(fps) || fps < 10 || fps > 240 || !Number.isFinite(durationMs) || durationMs <= 0 || durationMs > 60_500 || frameTimesMs.length < 2 || frameTimesMs[0] !== 0 || !Number.isInteger(stream.width) || stream.width <= 0 || !Number.isInteger(stream.height) || stream.height <= 0) throw new Error(`${path.basename(file)}: invalid metadata, expected 0-based video under 60s at 10–240fps`);
  // The existing reader samples a uniform frame cadence. If the source is VFR,
  // normalize locally before annotation so no timestamps from another file mix in.
  if (frameTimesMs.some((time, index) => !Number.isFinite(time) || time > durationMs || (index > 0 && (time <= frameTimesMs[index - 1] || Math.abs(time - frameTimesMs[index - 1] - 1000 / fps) > 2)))) throw new Error(`${path.basename(file)}: non-uniform/malformed timestamps; normalize to constant frame rate before annotating`);
  if (!matchesDecoderTimeline({ fps, durationMs, frameTimesMs })) throw new Error(`${path.basename(file)}: frame timeline does not match decoder duration/fps; normalize to video-only constant frame rate before annotating`);
  if (await hash(file) !== beforeHash) throw new Error(`${path.basename(file)}: clip changed during metadata review`);
  return { sha256: beforeHash, width: stream.width, height: stream.height, fps, durationMs, frameTimesMs };
}

const manifestFile = ordinaryFile(path.resolve(ROOT, values.manifest));
const sourceDir = realpathSync(path.dirname(manifestFile));
privateDir(sourceDir);
const manifestInput = hashedJson(manifestFile);
const manifest = recordingManifestSchema.parse(manifestInput.data);
validateManifest(manifest);
const kitFile = path.join(ROOT, "scripts/video-analysis/kits", `${manifest.kit}.json`);
const kitInput = hashedJson(kitFile);
const kit = kitInput.data as { name: string; items: FrozenCase[] };
if (kit.name !== manifest.kit || !Array.isArray(kit.items)) throw new Error("Invalid frozen kit");
const cases = new Map(kit.items.map(item => [item.id, item]));
const clips: Array<{ clip: RecordingClip; kitCase: FrozenCase; file: string; video: ProbedVideo }> = [];
const hashes = new Set<string>();
for (const clip of manifest.clips) {
  const kitCase = cases.get(clip.kitId);
  if (!kitCase) throw new Error(`${clip.id}: unknown frozen kit case ${clip.kitId}`);
  const file = path.join(sourceDir, clip.file);
  const video = await probeVideo(file);
  if (hashes.has(video.sha256)) throw new Error(`${clip.id}: duplicate video content`);
  hashes.add(video.sha256);
  clips.push({ clip, kitCase, file, video });
}
const reviewerFile = (id: string, side: "a" | "b") => path.join(sourceDir, `${id}.review-${side}.json`);

if (values.prepare) {
  // Validate all existing files before writing anything; never overwrite a human review.
  const pending: Array<{ file: string; text: string }> = [];
  for (const { clip, kitCase, video } of clips) {
    const frames = path.join(sourceDir, `${clip.id}.frames.csv`);
    const frameCsv = `frame,timeMs\n${video.frameTimesMs.map((time, index) => `${index},${time}`).join("\n")}\n`;
    if (existsSync(frames)) {
      if (readFileSync(ordinaryFile(frames), "utf8") !== frameCsv) throw new Error(`${clip.id}: existing frame index differs; use a new clip id`);
    } else pending.push({ file: frames, text: frameCsv });
    for (const side of ["a", "b"] as const) {
      const file = reviewerFile(clip.id, side);
      if (existsSync(file)) {
        const existing = json(ordinaryFile(file)) as { clipId?: string; videoSha256?: string };
        if (existing.clipId !== clip.id || existing.videoSha256 !== video.sha256) throw new Error(`${clip.id}: existing reviewer file is for a different clip; use a new id`);
      } else pending.push({ file, text: `${JSON.stringify({ version: 1, clipId: clip.id, videoSha256: video.sha256, annotator: "", method: manifest.mode === "fixture" ? "fixture" : "independent-frame-review", reviewedWithoutPrediction: false, scramble: "", inspection: null, moves: [], phases: [] }, null, 2)}\n` });
    }
    console.log(`${clip.id}: frozen kit ${clip.kitId}; scramble ${kitCase.scramble}; ${video.frameTimesMs.length} frames @ ${video.fps} fps (no move hints)`);
  }
  for (const { file, text } of pending) writeFileSync(file, text, { flag: "wx" });
  console.log(`Prepared ${pending.length} files; existing annotations unchanged.`);
} else {
  const output = path.resolve(ROOT, values.out!);
  const parent = realpathSync(path.dirname(output));
  privateDir(parent);
  if (existsSync(output)) throw new Error("Output must be a new directory; never mix stale labels with new ground truth");
  const records = [];
  for (const { clip, kitCase, file, video } of clips) {
    const files = [reviewerFile(clip.id, "a"), reviewerFile(clip.id, "b")] as const;
    const [first, second] = files.map(file => hashedJson(ordinaryFile(file)));
    const a = annotationSchema.parse(first.data);
    const b = annotationSchema.parse(second.data);
    const validated = validateGroundTruth(clip, manifest.mode, kitCase, video, a, b);
    records.push({ clip, file, video, validated, reviewers: [{ id: a.annotator, sha256: first.sha256 }, { id: b.annotator, sha256: second.sha256 }] });
  }
  const outputDir = path.join(parent, path.basename(output));
  mkdirSync(outputDir);
  try {
    for (const { clip, file, video, validated } of records) {
      const splitDir = path.join(outputDir, clip.split);
      mkdirSync(splitDir, { recursive: true });
      const frozenVideo = path.join(splitDir, `${clip.id}.webm`);
      copyFileSync(file, frozenVideo);
      if (await hash(frozenVideo) !== video.sha256) throw new Error(`${clip.id}: source clip changed during staging`);
      writeJsonNew(path.join(splitDir, `${clip.id}.json`), validated.label);
    }
    writeJsonNew(path.join(outputDir, "validation.json"), {
      version: 2, mode: manifest.mode, status: manifest.mode === "recorded" ? "declared-independent-review-consistent" : "fixture-only-not-real-evidence",
      kit: manifest.kit, kitSha256: kitInput.sha256, manifestSha256: manifestInput.sha256,
      clips: records.map(({ clip, video, validated, reviewers }) => ({ id: clip.id, kitId: clip.kitId, participant: clip.participant, device: clip.device, split: clip.split, consent: clip.consent, videoSha256: video.sha256, labelSha256: sha256Bytes(JSON.stringify(validated.label, null, 2) + "\n"), frames: video.frameTimesMs.length, fps: video.fps, reviewers, ...validated.agreement })),
    });
  } catch (error) {
    rmSync(outputDir, { recursive: true, force: true }); // Only our newly created staging directory.
    throw error;
  }
  console.log(`Validated ${records.length} clips; staged at ${outputDir}. ${manifest.mode === "fixture" ? "Fixture only — not real footage evidence." : "Reviewer declarations and internal consistency only — not a recognition accuracy result."}`);
}
