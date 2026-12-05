import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { build } from "esbuild";
import { chromium } from "@playwright/test";
import type { VideoLabel, VideoReconstruction } from "../../client/src/features/video-analysis";
import type { ReconstructResult } from "../../client/src/features/video-analysis/engine";
import { ROOT } from "./node-solver.mts";

const HELP = `Dựng lại move từ video tổng hợp bằng engine v1 rồi ghi kết quả để chấm bằng video:bench.

  pnpm video:recon --dir tmp/video-synthetic [--out tmp/video-predictions] [--limit N] [--debug]
  pnpm video:bench --labels tmp/video-synthetic --predictions tmp/video-predictions

Engine chạy trong Chromium như trên trang web: đọc từng khung hình, theo dõi tư thế khối, đo mức đổi màu sticker để tách chuyển động,
đọc 27 sticker ở mỗi lần khối đứng yên rồi beam search ra move. Chỉ dùng scramble và hướng cầm từ đáp án. --debug ghi thêm năng lượng từng khung.`;

const { values } = parseArgs({
  options: { dir: { type: "string", default: "tmp/video-synthetic" }, out: { type: "string", default: "tmp/video-predictions" }, limit: { type: "string" }, debug: { type: "boolean", default: false }, help: { type: "boolean", default: false } },
});
if (values.help) {
  console.log(HELP);
  process.exit(0);
}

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
const page = await browser.newPage();
page.on("pageerror", error => console.error("[page]", error.message));
await page.goto("about:blank");
await page.addScriptTag({ content: script });
mkdirSync(values.out, { recursive: true });

const files = readdirSync(values.dir)
  .filter(name => name.endsWith(".json") && existsSync(path.join(values.dir, name.replace(".json", ".webm"))))
  .sort()
  .slice(0, values.limit ? Number(values.limit) : undefined);
for (const file of files) {
  const label = JSON.parse(readFileSync(path.join(values.dir, file), "utf8")) as VideoLabel;
  const started = Date.now();
  const result = (await page.evaluate(
    value => (window as unknown as { reconstructFromBase64: (input: typeof value) => Promise<ReconstructResult> }).reconstructFromBase64(value),
    {
      base64: readFileSync(path.join(values.dir, file.replace(".json", ".webm"))).toString("base64"),
      scramble: label.scramble,
      inspection: label.inspection,
      fps: label.video.fps,
      durationMs: label.video.durationMs,
    }
  )) as ReconstructResult;
  if (values.debug) writeFileSync(path.join(values.out, file.replace(".json", ".energy.json")), JSON.stringify(result.energies));
  const prediction: VideoReconstruction = { version: 1, scramble: label.scramble, inspection: label.inspection, moves: result.moves, producer: "engine" };
  writeFileSync(path.join(values.out, file), JSON.stringify(prediction, null, 2));
  console.log(`${label.id}: ${label.moves.length} move thật, đoán ${result.moves.length} (${result.stills} lần dừng, ${result.runs} đoạn chuyển động, ngưỡng ${result.threshold.toFixed(2)}, mất dấu ${result.lostFrames} khung) ${((Date.now() - started) / 1000).toFixed(1)}s`);
}
await browser.close();
