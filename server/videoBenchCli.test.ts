import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";

it("writes a report and only enforces the recognition gate when requested", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "cfop-video-bench-"));
  try {
    const labels = path.join(dir, "labels.json");
    const predictions = path.join(dir, "predictions");
    const report = path.join(dir, "report.json");
    mkdirSync(predictions);
    const label = { version: 1, id: "synthetic-0001", source: "synthetic", scramble: "", inspection: "", moves: [{ move: "R" }, { move: "R'" }], phases: [] };
    writeFileSync(labels, JSON.stringify(label));
    const run = (...options: string[]) => spawnSync(process.execPath, ["--import", "tsx", "scripts/video-analysis/bench.mts", "--labels", labels, "--predictions", predictions, "--report", report, ...options], { cwd: path.resolve(import.meta.dirname, ".."), encoding: "utf8", timeout: 15_000 });
    const readReport = () => JSON.parse(readFileSync(report, "utf8"));

    const strictMissing = run("--enforce-gate");
    expect(strictMissing.stderr).toBe("");
    expect(strictMissing.status).toBe(1);
    expect(strictMissing.stdout).toContain("gate: FAIL");
    expect(readReport()).toMatchObject({ missing: [label.id], summary: { accuracy: 0, solveRate: 0, exactRate: 0, gate: { passed: false } }, scores: [{ accuracy: 0, editDistance: 2 }] });
    expect(run().status).toBe(0);

    const moves = label.moves.map((move, index) => ({ ...move, startMs: index * 100, endMs: (index + 1) * 100, confidence: 1 }));
    writeFileSync(path.join(predictions, `${label.id}.json`), JSON.stringify({ version: 1, scramble: "", inspection: "", producer: "engine", moves }));
    const strictPerfect = run("--enforce-gate");
    expect(strictPerfect.stderr).toBe("");
    expect(strictPerfect.status).toBe(0);
    expect(strictPerfect.stdout).toContain("gate: PASS");
    expect(readReport()).toMatchObject({ missing: [], summary: { accuracy: 1, solveRate: 1, gate: { passed: true } } });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
