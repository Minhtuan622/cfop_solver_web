import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { sha256Bytes, verifyFrozenSplit } from "../scripts/video-analysis/frozenSplit.mts";

type FrozenManifest = {
  version: number;
  mode: "fixture";
  status: "fixture-only-not-real-evidence";
  clips: Array<{ id: string; split: string; consent: boolean; labelSha256: string; videoSha256: string }>;
};
function fixture(run: (f: { dir: string; labels: string; manifest: string; data: FrozenManifest }) => void) {
  const dir = mkdtempSync(path.join(tmpdir(), "cfop-frozen-contract-"));
  const labels = path.join(dir, "holdout");
  const manifest = path.join(dir, "validation.json");
  try {
    mkdirSync(labels);
    const clips = ["a", "b"].map(id => {
      const label = JSON.stringify({ version: 1, id, source: "synthetic", scramble: "R", inspection: "",
        moves: [{ move: "R'", startMs: 10, endMs: 100 }], phases: [],
        video: { file: id + ".webm", width: 320, height: 180, fps: 30, durationMs: 1000 } });
      // Synthetic hash fixtures; never passed to a decoder, not recognition evidence.
      const video = Buffer.from("contract-only synthetic bytes " + id);
      writeFileSync(path.join(labels, id + ".json"), label);
      writeFileSync(path.join(labels, id + ".webm"), video);
      return { id, split: "holdout", consent: false, labelSha256: sha256Bytes(label), videoSha256: sha256Bytes(video) };
    });
    const data: FrozenManifest = { version: 2, mode: "fixture", status: "fixture-only-not-real-evidence", clips };
    writeFileSync(manifest, JSON.stringify(data));
    run({ dir, labels, manifest, data });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

it("requires exact frozen cohort, rejecting omission, extra pairs and wrong split", () => fixture(({ dir, labels }) => {
  expect([...verifyFrozenSplit(labels, true)!.entries.keys()]).toEqual(["a", "b"]);
  const wrong = path.join(dir, "development");
  mkdirSync(wrong);
  expect(() => verifyFrozenSplit(wrong, true)).toThrow(/membership mismatch/);
  const extra = path.join(labels, "extra.json");
  writeFileSync(extra, "{}");
  expect(() => verifyFrozenSplit(labels, true)).toThrow(/membership mismatch/);
  rmSync(extra);
  rmSync(path.join(labels, "b.json"));
  rmSync(path.join(labels, "b.webm"));
  expect(() => verifyFrozenSplit(labels, true)).toThrow(/membership mismatch/);
}));

it("rejects changed label bytes, changed or missing video and legacy/missing manifest", () => fixture(({ dir, labels, manifest, data }) => {
  const label = path.join(labels, "a.json"), video = path.join(labels, "a.webm");
  const original = readFileSync(label), originalVideo = readFileSync(video);
  writeFileSync(label, original.toString() + "\n");
  expect(() => verifyFrozenSplit(labels, true)).toThrow(/hash mismatch/);
  writeFileSync(label, original);
  writeFileSync(video, "changed");
  expect(() => verifyFrozenSplit(labels, true)).toThrow(/hash mismatch/);
  rmSync(video);
  expect(() => verifyFrozenSplit(labels, true)).toThrow(/membership mismatch/);
  writeFileSync(video, originalVideo);
  writeFileSync(manifest, JSON.stringify({ ...data, version: 1 }));
  expect(() => verifyFrozenSplit(labels, true)).toThrow(/legacy frozen manifest/);
  rmSync(manifest);
  expect(() => verifyFrozenSplit(labels, true)).toThrow(/Expected frozen/);
  const generic = path.join(dir, "generic");
  mkdirSync(generic);
  expect(verifyFrozenSplit(generic)).toBeNull();
}));

it("binds outputs to the exact cohort and does not credit stale or missing binding", () => fixture(({ dir, labels, manifest, data }) => {
  const predictions = path.join(dir, "predictions"), report = path.join(dir, "report.json");
  const cli = (script: string, args: string[]) => spawnSync(process.execPath, ["--import", "tsx", script, ...args], {
    cwd: path.resolve(import.meta.dirname, ".."), encoding: "utf8", timeout: 15000,
  });
  // No decoder: limit 0 still must bind every cancelled placeholder.
  const recon = cli("scripts/video-analysis/recon.mts", ["--dir", labels, "--out", predictions, "--blind", "--limit", "0", "--require-frozen"]);
  expect(recon.status, recon.stderr).toBe(0);
  const frozen = verifyFrozenSplit(labels, true)!;
  for (const [id, entry] of frozen.entries) {
    const file = path.join(predictions, id + ".json");
    expect(JSON.parse(readFileSync(file, "utf8")).frozenInput).toEqual(entry.input);
    writeFileSync(file, JSON.stringify({ version: 1, scramble: "R", inspection: "", producer: "engine",
      moves: [{ move: "R'", startMs: 10, endMs: 100, confidence: 1 }],
      benchmark: { mode: "blind", frame: "solved-end-relative", status: "complete", startMs: 10, endMs: 100, lostFrames: 0 },
      frozenInput: entry.input }));
  }
  const bench = () => cli("scripts/video-analysis/bench.mts", ["--labels", labels, "--predictions", predictions, "--blind", "--enforce-gate", "--require-frozen", "--report", report]);
  const good = bench();
  expect(good.status, good.stderr).toBe(0);
  expect(JSON.parse(readFileSync(report, "utf8"))).toMatchObject({
    frozen: { mode: "fixture", split: "holdout", total: 2, manifestSha256: frozen.manifestSha256 },
    validation: { total: 2, coverage: 1 },
  });
  const b = path.join(predictions, "b.json");
  const prior = JSON.parse(readFileSync(b, "utf8"));
  delete prior.frozenInput;
  writeFileSync(b, JSON.stringify(prior));
  expect(bench().status).toBe(1);
  expect(JSON.parse(readFileSync(report, "utf8"))).toMatchObject({
    unavailable: [{ id: "b", reason: "wrong-frozen-input" }], validation: { total: 2, coverage: 0.5 },
  });
  writeFileSync(manifest, JSON.stringify({ ...data, note: "new freeze bytes" }));
  expect(bench().status).toBe(1);
  expect(JSON.parse(readFileSync(report, "utf8"))).toMatchObject({
    unavailable: [{ id: "a", reason: "wrong-frozen-input" }, { id: "b", reason: "wrong-frozen-input" }], validation: { total: 2, coverage: 0 },
  });
}), 60000);

it("does not accept recorded strict benchmark without frozen split even if flag omitted", () => fixture(({ dir, labels, manifest }) => {
  const predictions = path.join(dir, "predictions");
  mkdirSync(predictions);
  rmSync(manifest);
  for (const id of ["a", "b"]) {
    const label = path.join(labels, id + ".json");
    writeFileSync(label, JSON.stringify({ ...JSON.parse(readFileSync(label, "utf8")), source: "recorded" }));
  }
  const result = spawnSync(process.execPath, ["--import", "tsx", "scripts/video-analysis/bench.mts", "--labels", labels, "--predictions", predictions, "--enforce-gate"], {
    cwd: path.resolve(import.meta.dirname, ".."), encoding: "utf8", timeout: 15000,
  });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("Recorded strict benchmark requires a verified frozen split");
}), 30000);
