import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { enginePrediction, unavailablePrediction } from "../client/src/features/video-analysis/lib/benchmarkPrediction";

it("keeps blind gate independent of raw move accuracy and refuses unavailable/legacy predictions", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "cfop-video-blind-"));
  try {
    const labels = path.join(dir, "labels.json");
    const predictions = path.join(dir, "predictions");
    const report = path.join(dir, "report.json");
    mkdirSync(predictions);
    const moves = ["D'", "L'", "x"].map((move, index) => ({ move, startMs: index * 300 + 100, endMs: index * 300 + 250, confidence: 1 }));
    const label = { version: 1, id: "rotated", source: "synthetic", scramble: "R U", inspection: "z2", moves, phases: [] };
    writeFileSync(labels, JSON.stringify(label));
    const predictionFile = path.join(predictions, "rotated.json");
    const run = (...options: string[]) => spawnSync(process.execPath, ["--import", "tsx", "scripts/video-analysis/bench.mts", "--labels", labels, "--predictions", predictions, "--report", report, "--blind", ...options], { cwd: path.resolve(import.meta.dirname, ".."), encoding: "utf8", timeout: 15_000 });
    const readReport = () => JSON.parse(readFileSync(report, "utf8"));
    const good = enginePrediction("blind", { moves, scramble: "x' L D", lostFrames: 0 });

    writeFileSync(predictionFile, JSON.stringify(good));
    expect(run("--enforce-gate").status).toBe(0);
    expect(readReport()).toMatchObject({ validation: { passed: true, coverage: 1 }, blind: { count: 1, startCorrect: 1, solvesFromTruth: 1 }, summary: { accuracy: 1 } });

    writeFileSync(predictionFile, JSON.stringify({ ...good, scramble: "F U" }));
    expect(run("--enforce-gate").status).toBe(1);
    expect(readReport()).toMatchObject({ summary: { accuracy: 1, gate: { passed: true } }, validation: { passed: false, blindPassed: false }, blind: { count: 1, startCorrect: 0 } });
    expect(run().status).toBe(0);

    writeFileSync(predictionFile, JSON.stringify(unavailablePrediction("blind", "cancelled", "interrupted")));
    expect(run("--enforce-gate").status).toBe(1);
    expect(readReport()).toMatchObject({ validation: { passed: false, coverage: 0 }, summary: { accuracy: 0 }, unavailable: [{ id: label.id, reason: "cancelled: interrupted" }] });

    writeFileSync(predictionFile, JSON.stringify({ version: 1, scramble: label.scramble, inspection: label.inspection, producer: "engine", moves }));
    expect(run("--enforce-gate").status).toBe(1);
    expect(readReport()).toMatchObject({ validation: { passed: false, coverage: 0 }, unavailable: [{ id: label.id, reason: "not-blind" }] });

    writeFileSync(predictionFile, "{");
    expect(run("--enforce-gate").status).toBe(1);
    expect(readReport()).toMatchObject({ unavailable: [{ id: label.id, reason: "invalid-prediction" }] });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 30_000);

it.each(["blind", "known"] as const)("rejects impossible timing in %s predictions before scoring", mode => {
  const dir = mkdtempSync(path.join(tmpdir(), "cfop-video-timeline-"));
  try {
    const labels = path.join(dir, "labels.json"), predictions = path.join(dir, "predictions"), report = path.join(dir, "report.json");
    mkdirSync(predictions);
    const moves = [{ move: "U'", startMs: 100, endMs: 200, confidence: 1 }, { move: "R'", startMs: 300, endMs: 400, confidence: 1 }];
    const label = { version: 1, id: "timeline", source: "synthetic", scramble: "R U", inspection: "", moves, phases: [], video: { file: "fixture.webm", width: 320, height: 180, fps: 30, durationMs: 1000 } };
    writeFileSync(labels, JSON.stringify(label));
    const run = (predicted: typeof moves) => {
      const result = mode === "blind"
        ? enginePrediction("blind", { moves: predicted, scramble: "R U", lostFrames: 0 })
        : enginePrediction("known", { moves: predicted, lostFrames: 0 }, { scramble: label.scramble, inspection: label.inspection });
      writeFileSync(path.join(predictions, "timeline.json"), JSON.stringify(result));
      return spawnSync(process.execPath, ["--import", "tsx", "scripts/video-analysis/bench.mts", "--labels", labels, "--predictions", predictions, "--report", report, "--enforce-gate", ...(mode === "blind" ? ["--blind"] : [])], { cwd: path.resolve(import.meta.dirname, ".."), encoding: "utf8", timeout: 15000 });
    };
    expect(run(moves).status).toBe(0);
    for (const invalid of [
      [{ ...moves[0], startMs: 700, endMs: 800 }, moves[1]],
      [{ ...moves[0], endMs: 350 }, moves[1]],
      [moves[0], { ...moves[1], startMs: 1200, endMs: 1300 }],
    ]) {
      expect(run(invalid).status).toBe(1);
      expect(JSON.parse(readFileSync(report, "utf8"))).toMatchObject({ unavailable: [{ id: "timeline", reason: "invalid-prediction-timeline" }], validation: { passed: false, total: 1, coverage: 0 }, summary: { accuracy: 0, medianTimingErrorMs: null } });
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}, 30000);

it("rejects malformed explicit known metadata even in a generic synthetic benchmark", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "cfop-known-artifact-"));
  try {
    const labels = path.join(dir, "labels.json"), predictions = path.join(dir, "predictions"), report = path.join(dir, "report.json");
    mkdirSync(predictions);
    const moves = [{ move: "R", startMs: 0, endMs: 100, confidence: 1 }, { move: "R'", startMs: 100, endMs: 200, confidence: 1 }];
    const label = { version: 1, id: "known", source: "synthetic", scramble: "", inspection: "", moves, phases: [] };
    writeFileSync(labels, JSON.stringify(label));
    const good = enginePrediction("known", { moves, lostFrames: 0 }, { scramble: "", inspection: "" });
    const run = (prediction: unknown) => {
      writeFileSync(path.join(predictions, "known.json"), JSON.stringify(prediction));
      return spawnSync(process.execPath, ["--import", "tsx", "scripts/video-analysis/bench.mts", "--labels", labels, "--predictions", predictions, "--report", report, "--enforce-gate"], { cwd: path.resolve(import.meta.dirname, ".."), encoding: "utf8", timeout: 15000 });
    };
    expect(run(good).status).toBe(0);
    for (const invalid of [
      { ...good, benchmark: { ...good.benchmark!, frame: "solved-end-relative" } },
      { ...good, scramble: "F", inspection: "z2" },
      { ...good, benchmark: { ...good.benchmark!, endMs: 300 } },
      { ...good, moves: [], benchmark: { ...good.benchmark!, status: "complete", startMs: null, endMs: null } },
    ]) {
      expect(run(invalid).status).toBe(1);
      expect(JSON.parse(readFileSync(report, "utf8"))).toMatchObject({ unavailable: [{ id: "known", reason: "invalid-known-metadata" }], validation: { passed: false, total: 1, coverage: 0 }, summary: { accuracy: 0 } });
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}, 30000);
