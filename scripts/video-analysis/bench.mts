import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { createRandom } from "../../client/src/features/video-analysis/lib/syntheticPlan";
import { createRecordedLabel, type KitItem } from "../../client/src/features/video-analysis/lib/recordingKit";
import { videoLabelSchema, type VideoLabel, type VideoReconstruction } from "../../client/src/features/video-analysis/lib/reconstruction";
import { DEFAULT_FLAG_THRESHOLD, RECOGNITION_GATE, scoreMissingPrediction, scoreReconstruction, summarizeScores, type ReconstructionScore } from "../../client/src/features/video-analysis/lib/reconstructionMetrics";
import { benchmarkPredictionSchema, benchmarkTimelineValid, knownBenchmarkMetadataValid, scoreBlindPrediction, type BlindDiagnostics } from "../../client/src/features/video-analysis/lib/benchmarkPrediction";
import { ROOT } from "./node-solver.mts";
import { verifyFrozenSplit } from "./frozenSplit.mts";

const HELP = `Chấm kết quả dựng lại so với đáp án.

  pnpm video:bench --labels <thư mục đáp án | kit.json> --predictions <thư mục> [--threshold 0.6] [--report out.json] [--blind] [--enforce-gate] [--require-frozen]
  pnpm video:bench --self-test [--labels ...]

Đáp án: thư mục *.json (VideoLabel, ví dụ đầu ra của video:synth) hoặc file kit trong scripts/video-analysis/kits/.
Kết quả: <thư mục>/<id>.json (VideoReconstruction). Lượt thiếu kết quả bị tính 0 điểm.
--blind chỉ nhận kết quả được đánh dấu đọc mù; không chấp nhận dự đoán legacy không rõ nguồn.
--enforce-gate trả mã thoát 1 nếu không đạt gate, thiếu/lỗi/huỷ kết quả hoặc kiểm trạng thái mù thất bại (vẫn ghi báo cáo).
--require-frozen xác minh toàn bộ split, hash đầu vào và đúng chế độ dự đoán engine (known nếu không bật --blind).
--self-test tạo kết quả giả có lỗi biết trước để kiểm chính bộ chấm (không cần video).
Điểm quyết định: độ chính xác >= ${RECOGNITION_GATE.accuracy * 100}% và lỗi được đánh dấu >= ${RECOGNITION_GATE.flagRecall * 100}%.`;

const { values } = parseArgs({
  options: {
    labels: { type: "string", default: "scripts/video-analysis/kits/kit-v1.json" },
    predictions: { type: "string" },
    threshold: { type: "string", default: String(DEFAULT_FLAG_THRESHOLD) },
    report: { type: "string" },
    "enforce-gate": { type: "boolean", default: false },
    blind: { type: "boolean", default: false },
    "self-test": { type: "boolean", default: false },
    "require-frozen": { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
});
if (values.help) {
  console.log(HELP);
  process.exit(0);
}

function loadLabels(target: string): VideoLabel[] {
  const resolved = path.resolve(ROOT, target);
  if (statSync(resolved).isDirectory())
    return readdirSync(resolved)
      .filter(file => file.endsWith(".json") && file !== "manifest.json")
      .sort()
      .map(file => videoLabelSchema.parse(JSON.parse(readFileSync(path.join(resolved, file), "utf8"))));
  const data = JSON.parse(readFileSync(resolved, "utf8"));
  if (Array.isArray(data?.items)) return (data.items as KitItem[]).map(createRecordedLabel);
  return (Array.isArray(data) ? data : [data]).map(item => videoLabelSchema.parse(item));
}

const percent = (value: number | null) => (value === null ? "–" : `${(value * 100).toFixed(1)}%`);

function printScores(title: string, scores: ReconstructionScore[]) {
  console.log(`\n${title}`);
  console.table(
    scores.map(score => ({
      id: score.id,
      moves: score.truthMoves,
      edits: score.editDistance,
      accuracy: percent(score.accuracy),
      flagged: `${score.flaggedErrors}/${score.editDistance}`,
      solves: score.solves ? "yes" : "no",
      timingMs: score.timingErrorsMs.length ? Math.round(score.timingErrorsMs.reduce((a, b) => a + b, 0) / score.timingErrorsMs.length) : "–",
    }))
  );
  const summary = summarizeScores(scores);
  console.log(
    `accuracy ${percent(summary.accuracy)} · flagged errors ${percent(summary.flagRecall)} · flag precision ${percent(summary.flagPrecision)} · exact ${percent(summary.exactRate)} · solves ${percent(summary.solveRate)} · median edits ${summary.medianEditsPerSolve ?? "–"} · median timing ${summary.medianTimingErrorMs === null ? "–" : `${Math.round(summary.medianTimingErrorMs)}ms`}`
  );
  console.log(`gate: ${summary.gate.passed ? "PASS" : "FAIL"} (accuracy ${summary.gate.accuracy ? "ok" : "low"}, flagged ${summary.gate.flagRecall ? "ok" : "low"})`);
  return summary;
}

/** Kết quả giả từ đáp án: thay/bỏ/thêm move theo tỉ lệ cho trước; lỗi được đánh dấu (move sai, hoặc move ngay sau chỗ bị bỏ sót) với xác suất `catchRate`. */
function simulatePrediction(label: VideoLabel, seed: number, errorRate: number, catchRate: number): VideoReconstruction {
  const random = createRandom(seed);
  const moves: VideoReconstruction["moves"] = [];
  let flagNext = false;
  const confidence = (wrong: boolean) => {
    const flagged = wrong ? random() < catchRate : flagNext || random() < 0.05;
    flagNext = false;
    return flagged ? 0.3 : 0.95;
  };
  label.moves.forEach((truth, index) => {
    const startMs = truth.startMs ?? index * 400;
    const endMs = truth.endMs ?? startMs + 200;
    const roll = random();
    if (roll < errorRate / 3) {
      flagNext = random() < catchRate;
      return;
    }
    if (roll < (2 * errorRate) / 3) {
      const wrong = truth.move.endsWith("'") ? truth.move.slice(0, -1) : truth.move.endsWith("2") ? truth.move.slice(0, -1) : `${truth.move}'`;
      moves.push({ move: wrong, startMs, endMs, confidence: confidence(true) });
      return;
    }
    moves.push({ move: truth.move, startMs, endMs, confidence: confidence(false) });
    if (roll < errorRate) moves.push({ move: "U", startMs: endMs, endMs: endMs + 1, confidence: confidence(true) });
  });
  return { version: 1, scramble: label.scramble, inspection: label.inspection, moves, producer: "engine" };
}

if (values["self-test"] && values["require-frozen"]) throw new Error("Self-test simulates predictions, not frozen evidence");
const frozen = verifyFrozenSplit(path.resolve(ROOT, values.labels), values["require-frozen"]);
const labels = frozen ? [...frozen.entries.values()].map(entry => videoLabelSchema.parse(JSON.parse(entry.labelBytes.toString("utf8")))) : loadLabels(values.labels);
if (!frozen && values["enforce-gate"] && !values["self-test"] && labels.some(label => label.source === "recorded")) {
  throw new Error("Recorded strict benchmark requires a verified frozen split; use ground-truth.mts and --require-frozen");
}
const threshold = Number(values.threshold);
if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) throw new Error(`--threshold must be between 0 and 1.\n\n${HELP}`);
const report: Record<string, unknown> = { labels: values.labels, threshold, gate: RECOGNITION_GATE };
if (frozen) report.frozen = { mode: frozen.mode, split: frozen.split, total: frozen.entries.size, manifestSha256: frozen.manifestSha256, evaluationMode: values.blind ? "blind" : "known" };

if (values["self-test"]) {
  const run = (title: string, seed: number, errorRate: number, catchRate: number) =>
    printScores(
      title,
      labels.map((label, index) =>
        scoreReconstruction(simulatePrediction(label, seed + index, errorRate, catchRate), label, { flagThreshold: threshold })
      )
    );
  const perfect = run("Self-test 1: perfect copy of the labels", 1, 0, 1);
  const good = run("Self-test 2: ~5% simulated errors, all of them flagged (should pass)", 1000, 0.05, 1);
  const weak = run("Self-test 3: ~15% simulated errors, ~50% of them flagged (should fail)", 2000, 0.15, 0.5);
  const ok = perfect.accuracy === 1 && perfect.solveRate === 1 && good.gate.passed && !weak.gate.passed;
  console.log(`\nself-test ${ok ? "OK" : "FAILED"}`);
  if (!ok) process.exitCode = 1;
} else {
  if (!values.predictions) throw new Error(`--predictions is required.\n\n${HELP}`);
  const predictionsDir = path.resolve(ROOT, values.predictions);
  const missing: string[] = [];
  const unavailable: Array<{ id: string; reason: string }> = [];
  const blind: Array<{ id: string; diagnostics: BlindDiagnostics }> = [];
  let blindCount = 0;
  const scores = labels.map(label => {
    const file = path.join(predictionsDir, `${label.id}.json`);
    if (!existsSync(file)) {
      missing.push(label.id);
      return scoreMissingPrediction(label);
    }
    let prediction;
    try {
      prediction = benchmarkPredictionSchema.parse(JSON.parse(readFileSync(file, "utf8")));
    } catch {
      unavailable.push({ id: label.id, reason: "invalid-prediction" });
      return scoreMissingPrediction(label);
    }
    const input = frozen?.entries.get(label.id)?.input;
    if (input && (!prediction.frozenInput || prediction.frozenInput.manifestSha256 !== input.manifestSha256
      || prediction.frozenInput.labelSha256 !== input.labelSha256 || prediction.frozenInput.videoSha256 !== input.videoSha256)) {
      unavailable.push({ id: label.id, reason: "wrong-frozen-input" });
      return scoreMissingPrediction(label);
    }
    if (frozen && prediction.producer !== "engine") {
      unavailable.push({ id: label.id, reason: "not-engine-prediction" });
      return scoreMissingPrediction(label);
    }
    if (frozen && !values.blind && prediction.benchmark?.mode !== "known") {
      unavailable.push({ id: label.id, reason: "not-known" });
      return scoreMissingPrediction(label);
    }
    if (values.blind && prediction.benchmark?.mode !== "blind") {
      unavailable.push({ id: label.id, reason: "not-blind" });
      return scoreMissingPrediction(label);
    }
    const metadata = prediction.benchmark;
    if (metadata?.status !== undefined && metadata.status !== "complete") {
      unavailable.push({ id: label.id, reason: `${metadata.status}: ${metadata.reason ?? "no-result"}` });
      return scoreMissingPrediction(label);
    }
    if (!benchmarkTimelineValid(prediction.moves, label.video)) {
      unavailable.push({ id: label.id, reason: "invalid-prediction-timeline" });
      return scoreMissingPrediction(label);
    }
    if (metadata?.mode === "known" && !knownBenchmarkMetadataValid(prediction, label)) {
      unavailable.push({ id: label.id, reason: "invalid-known-metadata" });
      return scoreMissingPrediction(label);
    }
    if (metadata?.mode === "blind") {
      blindCount += 1;
      if (metadata.frame !== "solved-end-relative" || metadata.startMs !== prediction.moves[0]?.startMs || metadata.endMs !== prediction.moves.at(-1)?.endMs || !prediction.moves.length) {
        unavailable.push({ id: label.id, reason: "invalid-blind-metadata" });
        return scoreMissingPrediction(label);
      }
      const result = scoreBlindPrediction(prediction, label, threshold);
      blind.push({ id: label.id, diagnostics: result.diagnostics });
      return result.score;
    }
    return scoreReconstruction(prediction, label, { flagThreshold: threshold });
  });
  const summary = printScores(`Scores (${labels.length} solves)`, scores);
  const complete = labels.length - missing.length - unavailable.length;
  const blindStartCorrect = blind.filter(item => item.diagnostics.startStateCorrect).length;
  const blindSolves = blind.filter(item => item.diagnostics.solvesFromTruth).length;
  // Recognition gate still scores notation equivalence/move confidence. Independent blind check is stricter:
  // all complete blind results must match the labelled starting state and solve independently.
  const blindPassed = blindCount === 0 ? !values.blind : blind.length === blindCount && blindStartCorrect === blindCount && blindSolves === blindCount;
  const passed = summary.gate.passed && complete === labels.length && blindPassed;
  report.summary = summary;
  report.scores = scores.map(({ ops: _ops, ...rest }) => rest);
  report.missing = missing;
  report.unavailable = unavailable;
  report.validation = { passed, complete, total: labels.length, coverage: labels.length ? complete / labels.length : 0, recognitionPassed: summary.gate.passed, blindPassed };
  report.blind = { count: blindCount, startCorrect: blindStartCorrect, solvesFromTruth: blindSolves, scores: blind };
  if (missing.length) console.log(`missing predictions: ${missing.join(", ")}`);
  if (unavailable.length) console.log(`unavailable predictions: ${unavailable.map(item => `${item.id} (${item.reason})`).join(", ")}`);
  if (blindCount || values.blind) console.log(`blind validation: ${blindPassed ? "PASS" : "FAIL"} · starting state ${blindStartCorrect}/${blindCount} · solves from independent truth ${blindSolves}/${blindCount}`);
  console.log(`validation: ${passed ? "PASS" : "FAIL"} · coverage ${complete}/${labels.length}`);
  if (values["enforce-gate"] && !passed) process.exitCode = 1;
}

if (values.report) {
  writeFileSync(path.resolve(ROOT, values.report), `${JSON.stringify(report, null, 2)}\n`);
  console.log(`report: ${values.report}`);
}
