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
