import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { build } from "esbuild";
import { chromium } from "@playwright/test";
import {
  createRandom,
  createSyntheticLabel,
  randomMoveScramble,
  type SolveSpeed,
  type VideoLabel,
} from "../../client/src/features/video-analysis";
import { INSPECTION, loadCfopSolver, ROOT } from "./node-solver.mts";

const HELP = `Sinh video tổng hợp (WebM) kèm đáp án JSON.

  pnpm video:synth [--count 3] [--seed 1] [--out tmp/video-synthetic]
                   [--width 960] [--height 540] [--fps 30] [--speed mixed|slow|normal|fast] [--labels-only]

Mỗi video: scramble ngẫu nhiên, lời giải CFOP từ bộ giải, góc máy/ánh sáng/nền/màu sticker/tay che đổi theo seed.
Cần đã build bộ giải (pnpm build:solver). Đặt PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH nếu Chromium nằm chỗ khác.`;

const { values } = parseArgs({
  options: {
    count: { type: "string", default: "3" },
    seed: { type: "string", default: "1" },
    out: { type: "string", default: "tmp/video-synthetic" },
    width: { type: "string", default: "960" },
    height: { type: "string", default: "540" },
    fps: { type: "string", default: "30" },
    speed: { type: "string", default: "mixed" },
    "labels-only": { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
});
if (values.help) {
  console.log(HELP);
  process.exit(0);
}

const count = Number(values.count);
const firstSeed = Number(values.seed);
const video = { width: Number(values.width), height: Number(values.height), fps: Number(values.fps) };
const speeds: SolveSpeed[] = values.speed === "mixed" ? ["slow", "normal", "fast"] : [values.speed as SolveSpeed];
if (!Number.isInteger(count) || count < 1 || !Number.isInteger(firstSeed) || firstSeed < 0 || ![video.width, video.height, video.fps].every(value => Number.isFinite(value) && value > 0) || speeds.some(speed => !["slow", "normal", "fast"].includes(speed)))
  throw new Error(`Invalid arguments.\n\n${HELP}`);
const outDir = path.resolve(ROOT, values.out);
mkdirSync(outDir, { recursive: true });

const solver = await loadCfopSolver();
const jobs: { seed: number; label: VideoLabel }[] = [];
for (let index = 0; index < count; index += 1) {
  const seed = firstSeed + index;
  // Luồng ngẫu nhiên riêng cho scramble để nội dung và cảnh không tương quan.
  const scramble = randomMoveScramble(createRandom(seed ^ 0x9e3779b9));
  const label = createSyntheticLabel({
    id: `synthetic-${String(seed).padStart(4, "0")}`,
    seed,
    scramble,
    inspection: INSPECTION,
    phases: solver.solve(scramble),
    video,
    speed: speeds[seed % speeds.length],
  });
  writeFileSync(path.join(outDir, `${label.id}.json`), `${JSON.stringify(label, null, 2)}\n`);
  jobs.push({ seed, label });
  console.log(`${label.id}: ${label.moves.length} moves, ${(label.video!.durationMs / 1000).toFixed(1)}s, ${speeds[seed % speeds.length]}`);
}
if (values["labels-only"]) process.exit(0);

const bundle = await build({
  entryPoints: [path.join(ROOT, "client/src/features/video-analysis/synthetic/browserEntry.ts")],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "chrome120",
  tsconfig: path.join(ROOT, "tsconfig.json"),
  write: false,
  logLevel: "warning",
});
const script = bundle.outputFiles[0].text;

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
try {
  const page = await browser.newPage();
  page.on("pageerror", error => console.error("[page]", error.message));
  // Trang https giả để có secure context (WebCodecs cần), phục vụ thẳng từ bộ nhớ.
  await page.route("https://synthetic.invalid/**", route =>
    route.request().url().endsWith("/render.js")
      ? route.fulfill({ contentType: "text/javascript", body: script })
      : route.fulfill({ contentType: "text/html", body: '<!DOCTYPE html><meta charset="utf-8"><script src="/render.js"></script>' })
  );
  await page.goto("https://synthetic.invalid/");
  const ready = await page.evaluate(() => ({ secure: isSecureContext, encoder: typeof VideoEncoder, render: typeof (window as { renderSyntheticVideo?: unknown }).renderSyntheticVideo }));
  if (!ready.secure || ready.encoder !== "function" || ready.render !== "function")
    throw new Error(`Browser cannot render: ${JSON.stringify(ready)}`);

  for (const { seed, label } of jobs) {
    const startedAt = performance.now();
    const result = await page.evaluate(input => (window as unknown as { renderSyntheticVideo: (value: typeof input) => Promise<{ base64: string; codec: string; frames: number }> }).renderSyntheticVideo(input), {
      seed,
      scramble: label.scramble,
      inspection: label.inspection,
      moves: label.moves.map(move => ({ move: move.move, startMs: move.startMs!, endMs: move.endMs! })),
      durationMs: label.video!.durationMs,
      render: label.render as never,
    });
    const file = path.join(outDir, label.video!.file);
    writeFileSync(file, Buffer.from(result.base64, "base64"));
    const seconds = ((performance.now() - startedAt) / 1000).toFixed(1);
    console.log(`${label.video!.file}: ${result.frames} frames, ${result.codec}, ${(Buffer.byteLength(result.base64, "base64") / 1e6).toFixed(2)} MB, ${seconds}s`);
  }
} finally {
  await browser.close();
}
console.log(`Saved to ${path.relative(ROOT, outDir) || "."}`);
