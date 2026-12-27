import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { build } from "esbuild";
import { chromium } from "@playwright/test";
import { videoLabelSchema } from "../../client/src/features/video-analysis/lib/reconstruction";
import type { BlindResult, ReconstructResult } from "../../client/src/features/video-analysis/engine";
import { enginePrediction, unavailablePrediction, type BenchmarkPrediction } from "../../client/src/features/video-analysis/lib/benchmarkPrediction";
import { ROOT } from "./node-solver.mts";
import { verifyFrozenSplit, sha256Bytes } from "./frozenSplit.mts";

const HELP = `Dựng lại move từ video tổng hợp bằng engine v1 rồi ghi kết quả để chấm bằng video:bench.

  pnpm video:recon --dir tmp/video-synthetic [--out tmp/video-predictions] [--limit N] [--debug] [--blind] [--require-frozen]
  pnpm video:bench --labels tmp/video-synthetic --predictions tmp/video-predictions [--blind --enforce-gate]

Engine chạy trong Chromium: đọc từng khung hình, theo dõi tư thế khối, đo mức đổi màu sticker rồi tìm move.
Mặc định dùng scramble/hướng cầm từ đáp án; --blind không truyền chúng vào engine và ghi đúng dự đoán mù.
Lượt chưa đọc, lỗi hoặc huỷ có trạng thái riêng, không được dùng lại dự đoán cũ. --require-frozen xác minh toàn bộ cohort và hash trước khi đọc. --debug ghi năng lượng từng khung.`;

const { values } = parseArgs({
  options: { dir: { type: "string", default: "tmp/video-synthetic" }, out: { type: "string", default: "tmp/video-predictions" }, limit: { type: "string" }, debug: { type: "boolean", default: false }, blind: { type: "boolean", default: false }, "require-frozen": { type: "boolean", default: false }, help: { type: "boolean", default: false } },
});
if (values.help) {
  console.log(HELP);
  process.exit(0);
}

const mode = values.blind ? "blind" : "known";
const frozen = verifyFrozenSplit(values.dir, values["require-frozen"]);
const labels = frozen ? [...frozen.entries].map(([id, entry]) => ({ label: videoLabelSchema.parse(JSON.parse(entry.labelBytes.toString("utf8"))), file: id + ".json" })) : readdirSync(values.dir)
  .filter(name => name.endsWith(".json") && name !== "manifest.json" && !name.endsWith(".energy.json"))
  .sort()
  .map(file => ({ label: videoLabelSchema.parse(JSON.parse(readFileSync(path.join(values.dir, file), "utf8"))), file }));
if (new Set(labels.map(({ label }) => label.id)).size !== labels.length) throw new Error("Duplicate label id");
const limit = values.limit === undefined ? labels.length : Number(values.limit);
if (!Number.isSafeInteger(limit) || limit < 0) throw new Error("--limit must be a nonnegative integer");

if (path.resolve(values.dir) === path.resolve(values.out)) throw new Error("Output directory must differ from label directory");
mkdirSync(values.out, { recursive: true });
function writePrediction(id: string, prediction: BenchmarkPrediction) {
  const target = path.join(values.out, `${id}.json`);
  const partial = `${target}.part`;
  const input = frozen?.entries.get(id)?.input;
  writeFileSync(partial, JSON.stringify(input ? { ...prediction, frozenInput: input } : prediction, null, 2));
  renameSync(partial, target);
}

// Mark every label before starting Chromium, including ones excluded by --limit. If interrupted no old success survives.
for (const { label } of labels) writePrediction(label.id, unavailablePrediction(mode, "cancelled", "not-processed"));
const jobs = labels.slice(0, limit).filter(({ label, file }) => {
  const video = path.join(values.dir, file.replace(".json", ".webm"));
  if (label.video && existsSync(video)) return true;
  writePrediction(label.id, unavailablePrediction(mode, "failed", "missing-video-or-metadata"));
  console.log(`${label.id}: missing video or metadata`);
  return false;
});
// No decoder is needed if every selected input is missing or --limit is zero.
if (!jobs.length) process.exit(0);

const bundle = await build({
  entryPoints: [path.join(ROOT, "client/src/features/video-analysis/engine/browserEntry.ts")],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "chrome120",
  tsconfig: path.join(ROOT, "tsconfig.json"),
  write: false,
  logLevel: "warning",
});
const script = bundle.outputFiles[0].text;

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  page.on("pageerror", error => console.error("[page]", error.message));
  await page.goto("about:blank");
  await page.addScriptTag({ content: script });

  for (const { label, file } of jobs) {
    const video = path.join(values.dir, file.replace(".json", ".webm"));
    const started = Date.now();
    try {
      const videoBytes = readFileSync(video);
      const input = frozen?.entries.get(label.id)?.input;
      if (input && sha256Bytes(videoBytes) !== input.videoSha256) throw new Error("Frozen video changed after verification");
      const common = {
        base64: videoBytes.toString("base64"),
        fps: label.video!.fps,
        durationMs: label.video!.durationMs,
      };
      // The blind request does not even send ground-truth scramble and inspection across the browser boundary.
      const request = values.blind ? { ...common, blind: true as const } : { ...common, blind: false as const, scramble: label.scramble, inspection: label.inspection };
      const result = await page.evaluate(
        value => (window as unknown as { reconstructFromBase64: (input: typeof value) => Promise<ReconstructResult | BlindResult> }).reconstructFromBase64(value),
        request
      );
      if (values.debug) writeFileSync(path.join(values.out, `${label.id}.energy.json`), JSON.stringify(result.energies));
      const prediction = mode === "blind"
        ? enginePrediction("blind", result)
        : enginePrediction("known", result, { scramble: label.scramble, inspection: label.inspection });
      writePrediction(label.id, prediction);
      console.log(`${label.id}: ${label.moves.length} move thật, đoán ${result.moves.length} (${result.stills} lần dừng, ${result.runs} đoạn chuyển động, ngưỡng ${result.threshold.toFixed(2)}, mất dấu ${result.lostFrames} khung) ${((Date.now() - started) / 1000).toFixed(1)}s${prediction.benchmark?.reason ? ` · ${prediction.benchmark.reason}` : ""}`);
    } catch (error) {
      writePrediction(label.id, unavailablePrediction(mode, "failed", "reconstruction-error"));
      console.error(`${label.id}:`, error);
      process.exitCode = 1;
    }
  }
} finally {
  await browser.close();
}
