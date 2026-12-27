import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { checkReconstruction, videoLabelSchema } from "../client/src/features/video-analysis/lib/reconstruction";

it("rejects missing consent and nonlocal clip paths at the CLI before creating output or running a decoder", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "cfop-ground-truth-cli-"));
  try {
    const manifest = path.join(dir, "manifest.json");
    const out = path.join(dir, "frozen");
    const clip = { id: "clip-01", kitId: "kit-01", file: "missing.webm", participant: "p01", device: "d01", split: "holdout", consent: false };
    const run = () => spawnSync(process.execPath, ["--import", "tsx", "scripts/video-analysis/ground-truth.mts", "--manifest", manifest, "--out", out], { cwd: path.resolve(import.meta.dirname, ".."), encoding: "utf8", timeout: 15_000 });
    writeFileSync(manifest, JSON.stringify({ version: 1, mode: "recorded", kit: "kit-v1", clips: [clip] }));
    const noConsent = run();
    expect(noConsent.status).toBe(1);
    expect(noConsent.stderr).toContain("consent declaration required");
    expect(existsSync(out)).toBe(false);
    writeFileSync(manifest, JSON.stringify({ version: 1, mode: "recorded", kit: "kit-v1", clips: [{ ...clip, consent: true, file: "https://example.test/clip.webm" }] }));
    const remote = run();
    expect(remote.status).toBe(1);
    expect(remote.stderr).toContain("Invalid string");
    expect(existsSync(out)).toBe(false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 30_000);


it("pins the synthetic smoke fixture bytes and verifies its local decoder label without invented time marks", () => {
  const fixtures = path.resolve(import.meta.dirname, "../e2e/fixtures/video-analysis");
  const metadata = JSON.parse(readFileSync(path.join(fixtures, "tiny-solve.metadata.json"), "utf8"));
  const truth = JSON.parse(readFileSync(path.join(fixtures, "tiny-solve.json"), "utf8")) as { scramble: string; inspection: string; moves: string[] };
  expect(metadata.source).toBe("synthetic");
  expect(metadata.codec).toBe("vp9");
  expect(createHash("sha256").update(readFileSync(path.join(fixtures, "tiny-solve.webm"))).digest("hex")).toBe(metadata.sha256);
  const label = videoLabelSchema.parse({ version: 1, id: "synthetic-smoke", source: "synthetic", scramble: truth.scramble, inspection: truth.inspection,
    moves: truth.moves.map(move => ({ move })), phases: [], video: metadata.video });
  expect(label.video).toMatchObject({ file: "synthetic-smoke.webm", width: 320, height: 180, fps: 30, durationMs: 15533.333 });
  expect(Math.round(label.video!.durationMs * label.video!.fps / 1000)).toBe(metadata.frameCount);
  expect(metadata.frameCount).toBe(466);
  expect(checkReconstruction(label).valid).toBe(true);
  expect(label.moves.every(move => move.startMs === undefined && move.endMs === undefined)).toBe(true);
});
