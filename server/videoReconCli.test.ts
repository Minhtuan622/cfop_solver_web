import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";

it("marks selected missing video failed and unprocessed label cancelled instead of reusing old output", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "cfop-video-recon-"));
  try {
    const labels = path.join(dir, "labels");
    const predictions = path.join(dir, "predictions");
    mkdirSync(labels);
    mkdirSync(predictions);
    for (const id of ["a", "b"]) {
      const label = { version: 1, id, source: "synthetic", scramble: "R", inspection: "", moves: [{ move: "R'" }], phases: [] };
      writeFileSync(path.join(labels, id + ".json"), JSON.stringify(label));
      writeFileSync(path.join(predictions, id + ".json"), JSON.stringify({ version: 1, scramble: "R", inspection: "", producer: "engine", moves: [{ move: "R'", startMs: 10, endMs: 100, confidence: 1 }] }));
    }
    const run = spawnSync(process.execPath, ["--import", "tsx", "scripts/video-analysis/recon.mts", "--dir", labels, "--out", predictions, "--limit", "1", "--blind"], { cwd: path.resolve(import.meta.dirname, ".."), encoding: "utf8", timeout: 15_000 });
    expect(run.status).toBe(0);
    const read = (id: string) => JSON.parse(readFileSync(path.join(predictions, id + ".json"), "utf8"));
    expect(read("a")).toMatchObject({ moves: [], scramble: "", inspection: "", benchmark: { mode: "blind", status: "failed", reason: "missing-video-or-metadata" } });
    expect(read("b")).toMatchObject({ moves: [], scramble: "", inspection: "", benchmark: { mode: "blind", status: "cancelled", reason: "not-processed" } });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
