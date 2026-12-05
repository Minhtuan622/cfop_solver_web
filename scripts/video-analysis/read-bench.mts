import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";
import { applyFastMoves } from "../../client/src/lib/fastCube";
import { solveStartState } from "../../client/src/features/video-analysis";
import {
  ColorPalette,
  fitCubePose,
  sampleVisibleStickers,
  type FrameImage,
} from "../../client/src/features/video-analysis/reader";
import type { VideoLabel } from "../../client/src/features/video-analysis";

const HELP = `Đo bộ đọc màu sticker trên video tổng hợp.

  pnpm video:read --dir tmp/video-synthetic [--frames 25] [--report out.json] [--dump thư-mục]

Với mỗi video: lấy các khung hình khối đứng yên (không có move nào đang chạy), tìm khối, đọc 27 sticker của ba mặt U/R/F,
phân loại màu bằng bảng màu học từ các sticker không bị che ở khung đầu (đáp án trạng thái đầu đã biết vì scramble là bắt buộc), rồi so với trạng thái thật. --dump ghi khung hình và tư thế để vẽ chồng kiểm bằng mắt.`;

const { values } = parseArgs({
  options: { dir: { type: "string", default: "tmp/video-synthetic" }, frames: { type: "string", default: "25" }, report: { type: "string" }, dump: { type: "string" }, help: { type: "boolean", default: false } },
});
if (values.help) {
  console.log(HELP);
  process.exit(0);
}

type Label = VideoLabel & { render?: { hands?: unknown } };

function stationaryTimes(label: Label, count: number): number[] {
  const times: number[] = [];
  const moves = label.moves;
  times.push(Math.max(0, (moves[0]?.startMs ?? 1000) - 300));
  const gaps: number[] = [];
  for (let index = 0; index < moves.length - 1; index += 1) {
    const from = moves[index].endMs + 120;
    const to = moves[index + 1].startMs - 40;
    if (to - from >= 60) gaps.push(Math.round((from + to) / 2));
  }
  const step = Math.max(1, Math.floor(gaps.length / Math.max(1, count - 1)));
  for (let index = 0; index < gaps.length && times.length < count; index += step) times.push(gaps[index]);
  return times;
}

function moveIndexAt(label: Label, timeMs: number): number {
  let count = 0;
  for (const move of label.moves) if (move.endMs <= timeMs) count += 1;
  return count;
}

async function decode(page: import("@playwright/test").Page, bytes: Buffer, times: number[]) {
  return page.evaluate(
    async ({ base64, times }) => {
      const blob = new Blob([Uint8Array.from(atob(base64), char => char.charCodeAt(0))], { type: "video/webm" });
      const video = document.createElement("video");
      video.muted = true;
      video.src = URL.createObjectURL(blob);
      await new Promise(resolve => (video.onloadeddata = resolve));
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      const frames: { width: number; height: number; base64: string }[] = [];
      for (const time of times) {
        // Tua đúng vị trí hiện tại thì trình duyệt không bắn `seeked`: bỏ qua bước chờ.
        if (Math.abs(video.currentTime - time / 1000) > 1e-3) {
          video.currentTime = time / 1000;
          await new Promise(resolve => (video.onseeked = resolve));
        }
        context.drawImage(video, 0, 0);
        const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
        let binary = "";
        for (let offset = 0; offset < data.length; offset += 0x8000) binary += String.fromCharCode(...data.subarray(offset, offset + 0x8000));
        frames.push({ width: canvas.width, height: canvas.height, base64: btoa(binary) });
      }
      return frames;
    },
    { base64: bytes.toString("base64"), times }
  );
}

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  args: ["--no-sandbox"],
});
const page = await browser.newPage();
await page.goto("about:blank");

type Row = { id: string; hands: boolean; frames: number; located: number; stickers: number; correct: number; occluded: number; readable: number; readableCorrect: number; startCorrect: number; missingLetters: string[] };
const rows: Row[] = [];
for (const file of readdirSync(values.dir).filter(name => name.endsWith(".json") && existsSync(path.join(values.dir, name.replace(".json", ".webm")))).sort()) {
  const label = JSON.parse(readFileSync(path.join(values.dir, file), "utf8")) as Label;
  const times = stationaryTimes(label, Number(values.frames));
  const raw = await decode(page, readFileSync(path.join(values.dir, file.replace(".json", ".webm"))), times);
  const states = [solveStartState(label.scramble, label.inspection)];
  for (const move of label.moves) states.push(applyFastMoves(states.at(-1)!, move.move));

  const frames: FrameImage[] = raw.map(item => ({ width: item.width, height: item.height, data: Buffer.from(item.base64, "base64") }));
  const startFit = fitCubePose(frames[0]);
  const startSamples = startFit ? sampleVisibleStickers(frames[0], startFit.pose) : [];
  const palette = new ColorPalette(startSamples.filter(sample => !sample.occluded).map(sample => ({ letter: states[0][sample.facelet], rgb: sample.rgb })));
  const row: Row = { id: label.id, hands: Boolean(label.render?.hands), frames: frames.length, located: 0, stickers: 0, correct: 0, occluded: 0, readable: 0, readableCorrect: 0, startCorrect: 0, missingLetters: [] };
  row.missingLetters = ["U", "R", "F", "D", "L", "B"].filter(letter => !palette.letters.includes(letter));
  frames.forEach((frame, index) => {
    const fit = fitCubePose(frame, { previous: startFit?.pose });
    if (!fit) return;
    row.located += 1;
    const truth = states[moveIndexAt(label, times[index])];
    const frameSamples = sampleVisibleStickers(frame, fit.pose);
    if (values.dump) {
      mkdirSync(values.dump, { recursive: true });
      const tag = `${label.id}-${index}`;
      writeFileSync(path.join(values.dump, `${tag}.rgba`), frame.data);
      writeFileSync(
        path.join(values.dump, `${tag}.json`),
        JSON.stringify({ width: frame.width, height: frame.height, pose: fit.pose, samples: frameSamples.map(sample => ({ ...sample, truth: truth[sample.facelet], read: palette.classify(sample.rgb).letter })) })
      );
    }
    for (const sample of frameSamples) {
      row.stickers += 1;
      const ok = palette.classify(sample.rgb).letter === truth[sample.facelet];
      if (ok) row.correct += 1;
      if (sample.occluded) row.occluded += 1;
      else {
        row.readable += 1;
        if (ok) row.readableCorrect += 1;
      }
      if (index === 0 && ok) row.startCorrect += 1;
    }
  });
  rows.push(row);
  const accuracy = row.stickers ? ((100 * row.correct) / row.stickers).toFixed(1) : "—";
  console.log(`${row.id} hands=${row.hands ? "y" : "n"} located ${row.located}/${row.frames} sticker ${accuracy}% (đọc được ${row.readable ? ((100 * row.readableCorrect) / row.readable).toFixed(1) : "—"}%, bị che ${row.stickers ? ((100 * row.occluded) / row.stickers).toFixed(1) : "—"}%) start ${row.startCorrect}/27 missing=${row.missingLetters.join("") || "-"}`);
}
await browser.close();
const stickers = rows.reduce((sum, row) => sum + row.stickers, 0);
const correct = rows.reduce((sum, row) => sum + row.correct, 0);
const readable = rows.reduce((sum, row) => sum + row.readable, 0);
const readableCorrect = rows.reduce((sum, row) => sum + row.readableCorrect, 0);
console.log(`Tổng: ${((100 * correct) / Math.max(1, stickers)).toFixed(1)}% sticker đúng (${correct}/${stickers}); sticker không bị che: ${((100 * readableCorrect) / Math.max(1, readable)).toFixed(1)}% (${readableCorrect}/${readable}) trên ${rows.length} video`);
if (values.report) writeFileSync(values.report, JSON.stringify({ rows, accuracy: correct / Math.max(1, stickers) }, null, 2));
