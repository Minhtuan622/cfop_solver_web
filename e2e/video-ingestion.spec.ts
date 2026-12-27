import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";

const execute = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fixtures = path.join(root, "e2e", "fixtures", "video-analysis");

test("synthetic fixture reaches the blind decoder and records coverage, without an accuracy claim", async () => {
  test.skip(process.env.RUN_VIDEO_INGEST_SMOKE !== "1", "Opt-in decoder smoke; run with RUN_VIDEO_INGEST_SMOKE=1 on supported Chromium.");
  const work = mkdtempSync(path.join(tmpdir(), "cfop-video-ingestion-"));
  try {
    const labels = path.join(work, "labels");
    const predictions = path.join(work, "predictions");
    const report = path.join(work, "report.json");
    mkdirSync(labels);
    const clip = path.join(fixtures, "tiny-solve.webm");
    const truth = JSON.parse(readFileSync(path.join(fixtures, "tiny-solve.json"), "utf8")) as { scramble: string; inspection: string; moves: string[] };
    // Actual ffprobe metadata for these exact synthetic fixture bytes, not the
    // phone recording kit, and no invented per-move timestamps/reviewer claims.
    const metadata = JSON.parse(readFileSync(path.join(fixtures, "tiny-solve.metadata.json"), "utf8"));
    expect(metadata.source).toBe("synthetic");
    expect(createHash("sha256").update(readFileSync(clip)).digest("hex")).toBe(metadata.sha256);
    const id = "synthetic-smoke";
    expect(metadata.video.file).toBe(id + ".webm");
    copyFileSync(clip, path.join(labels, metadata.video.file));
    writeFileSync(path.join(labels, id + ".json"), JSON.stringify({
      version: 1, id, source: "synthetic", scramble: truth.scramble, inspection: truth.inspection,
      moves: truth.moves.map(move => ({ move })), phases: [],
      video: metadata.video,
    }));
    // New directory, actual CLI, no --limit 0 or fake prediction. Existing
    // browser CI already installs Chromium; this test adds no dependencies.
    await execute(process.execPath, ["--import", "tsx", "scripts/video-analysis/recon.mts", "--dir", labels, "--out", predictions, "--blind"], {
      cwd: root, timeout: 70_000,
    });
    const prediction = JSON.parse(readFileSync(path.join(predictions, id + ".json"), "utf8"));
    expect(prediction.benchmark.mode).toBe("blind");
    expect(prediction.benchmark.frame).toBe("solved-end-relative");
    expect(["complete", "failed"]).toContain(prediction.benchmark.status);
    expect(prediction.benchmark.reason).not.toBe("missing-video-or-metadata");
    // Lost frame count is emitted by the actual engine, including tracking
    // failure. A decoder crash or unprocessed job is not a successful smoke.
    expect(typeof prediction.benchmark.lostFrames).toBe("number");
    expect(prediction.benchmark.lostFrames).toBeGreaterThanOrEqual(0);
    await execute(process.execPath, ["--import", "tsx", "scripts/video-analysis/bench.mts", "--labels", labels, "--predictions", predictions, "--blind", "--report", report], {
      cwd: root, timeout: 15_000,
    });
    const result = JSON.parse(readFileSync(report, "utf8"));
    expect(result.validation.total).toBe(1);
    const complete = prediction.benchmark.status === "complete" ? 1 : 0;
    expect(result.validation.complete).toBe(complete);
    expect(result.validation.coverage).toBe(complete);
    expect(result.missing).toEqual([]);
    if (!complete) expect(result.unavailable).toContainEqual({ id, reason: `failed: ${prediction.benchmark.reason}` });
    // Deliberately no recognition accuracy threshold on a single synthetic clip.
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
