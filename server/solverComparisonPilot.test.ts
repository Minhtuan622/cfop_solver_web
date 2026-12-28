import { test, expect } from "vitest";
import { fork, execFileSync, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { SOLVER_TIMEOUT_MS } from "@/lib/solverEngine";
import { SOLVER_NODE_BUDGET, SOLVER_TIME_BUDGET_SEC } from "@/lib/solverBudget";
import type { WorkerRequest } from "@/lib/wasmSolverCore";
import type { CrossColor, SolverResult } from "@/lib/solverRuntime";
import { scrambledState } from "@/lib/scrambleOrientation";
import { alternativeOpening, isVerifiedOpeningCandidate, isVerifiedSameOpeningCandidate, sameOpeningSlotOrder, sameSolutionSequence, solutionMeasures, verifiedF2lTurnMeasures } from "@/features/solver/lib/solutionComparison";

const BASE = "1c4404499b68e9521638736026813c26cf78bc2a";
const BRANCH = "refs/heads/diag/solver-comparison-six-holds-261229";
const enabled = process.env.GITHUB_ACTIONS === "true" && process.env.GITHUB_EVENT_NAME === "push" && process.env.GITHUB_REF === BRANCH;
const STARTUP_MS = 45_000;
const PILOT_MS = 360_000;
const HOLDS = ["U", "R", "F", "D", "L", "B"] as const satisfies readonly CrossColor[];
const settings = { opening: "cross", lastLayer: "auto", openingDepth: 8, directNodeBudget: 5000, openingFindResult: false } as const;
const verifyOptions = { lastLayer: "auto", openingFindResult: false, excludedSlots: [] };

type Attempt = { status: string; seconds?: number; result?: SolverResult };
function measure(result: SolverResult, state: string, crossColor: CrossColor) {
  const phase = verifiedF2lTurnMeasures(result, state, crossColor);
  return { ...solutionMeasures(result), throughF2l: phase?.throughF2l ?? null, afterF2l: phase?.afterF2l ?? null, achieved: result.opening.achieved, didFallback: result.opening.did_fallback };
}
const validStatus = new Set(["verified", "verified-distinct", "identical-fallback", "identical-original", "identical-other"]);
function report(attempt: Attempt, state: string, crossColor: CrossColor) {
  return { status: attempt.status, seconds: attempt.seconds ?? null, metrics: attempt.result && validStatus.has(attempt.status) ? measure(attempt.result, state, crossColor) : null };
}
type Report = ReturnType<typeof report>;
type Row = { case: string; scramble: string; crossColor: CrossColor; base: Report; alternative: Report; sameOpening: Report };
const identicalStatus = (r: SolverResult) => r.opening.did_fallback ? "identical-fallback" : "identical-original";

test.skipIf(!enabled)("bounded solver comparison pilot on all fixed cases across six Cross holds", async () => {
  const sha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  expect(sha).toBe(process.env.GITHUB_SHA);
  const fixtureUrl = new URL("../scripts/bench-scrambles.json", import.meta.url);
  const fixtures = readFileSync(fixtureUrl);
  const cases = JSON.parse(fixtures.toString("utf8")) as { specified: string[]; random: string[] };
  expect(cases.specified.length).toBe(3);
  expect(cases.random.length).toBe(8);
  const hash = (data: Buffer) => createHash("sha256").update(data).digest("hex");
  expect(hash(fixtures)).toBe("ea591de0241fc70c028de52823764566adeacbaaba7ffcc01e88087078baa792");
  const hashes = Object.fromEntries(["solver_wasm.js", "solver_wasm_bg.wasm"].map(name => [name, hash(readFileSync(new URL("../packages/solver/solver-wasm/pkg/" + name, import.meta.url)))]));
  console.log("SOLVER_COMPARISON_PILOT_META " + JSON.stringify({ sha, expectedParent: BASE, fixtureSha256: hash(fixtures), hashes, settings, holds: HOLDS, pairedCases: 66, independentScrambles: 11, order: "case-major, hold start rotates by case index", node: process.version, platform: process.platform, arch: process.arch, timeoutMs: SOLVER_TIMEOUT_MS, engineBudgetSec: SOLVER_TIME_BUDGET_SEC, engineNodeBudget: SOLVER_NODE_BUDGET, pilotMs: PILOT_MS, note: "Warm Node IPC and engine wall time; fixtures converted through Home scrambledState. One attempt per lane; timeouts right-censored. Six holds are repeated measures of the same 11 scrambles, not 66 independent scrambles. U controls compare to the prior U-only diagnostic. Concurrent CI suites may affect wall time; not an isolated benchmark or browser/mobile performance." }));
  const deadline = performance.now() + PILOT_MS;
  let worker: ChildProcess | null = null;
  let id = 0;
  let failedInitialization = false;
  const stop = () => { const child = worker; worker = null; child?.kill("SIGKILL"); };
  const start = async () => {
    if (worker) return;
    const child = fork(fileURLToPath(new URL("../scripts/solver-comparison-pilot-worker.mts", import.meta.url)), [], { execArgv: ["--import", "tsx"], stdio: ["ignore", "ignore", "ignore", "ipc"], env: { PATH: process.env.PATH, HOME: process.env.HOME, LANG: "C.UTF-8" } });
    worker = child;
    await new Promise<void>((resolve, reject) => {
      const clean = () => { clearTimeout(timer); child.off("message", message); child.off("exit", exited); child.off("error", errored); };
      const fail = () => { clean(); stop(); reject(new Error("Pilot WASM initialization failed")); };
      const message = (data: unknown) => { if ((data as { ready?: boolean })?.ready) { clean(); resolve(); } else fail(); };
      const exited = () => fail();
      const errored = () => fail();
      const timer = setTimeout(fail, STARTUP_MS);
      child.once("message", message); child.once("exit", exited); child.once("error", errored);
    });
  };
  const solve = async (request: Omit<WorkerRequest, "id">): Promise<Attempt> => {
    if (failedInitialization) return { status: "not-attempted-init-failed" };
    if (worker && !worker.connected) stop();
    if (deadline - performance.now() < SOLVER_TIMEOUT_MS + (worker ? 0 : STARTUP_MS)) return { status: "not-attempted-pilot-budget" };
    try { await start(); } catch { failedInitialization = true; return { status: "pilot-init-failed" }; }
    const child = worker!;
    const started = performance.now(), reqId = ++id;
    return new Promise(resolve => {
      let done = false;
      const finish = (result: Attempt) => {
        if (done) return;
        done = true;
        clearTimeout(timer); child.off("message", receive); child.off("exit", exited); child.off("error", errored);
        resolve({ ...result, seconds: (performance.now() - started) / 1000 });
      };
      const receive = (data: unknown) => {
        const r = data as { id: number; ok: boolean; output?: string; code?: string };
        if (r.id !== reqId) return;
        if (!r.ok) { finish({ status: r.code === "search_limit" ? "engine-limit" : "engine-error" }); return; }
        try { finish({ status: "received", result: JSON.parse(r.output!) }); }
        catch { finish({ status: "invalid-output" }); }
      };
      const exited = () => { worker = null; finish({ status: "worker-exit" }); };
      const errored = () => { if (done) return; finish({ status: "worker-error" }); stop(); };
      const timer = setTimeout(() => { finish({ status: "timeout" }); stop(); }, SOLVER_TIMEOUT_MS);
      child.on("message", receive); child.once("exit", exited); child.once("error", errored);
      try { child.send({ ...request, id: reqId }, error => { if (error) errored(); }); }
      catch { errored(); }
    });
  };
  const rows: Row[] = [];
  try {
    for (const group of ["specified", "random"] as const) for (const [index, scramble] of cases[group].entries()) {
      const state = scrambledState(scramble);
      const caseIndex = (group === "random" ? cases.specified.length : 0) + index;
      for (let offset = 0; offset < HOLDS.length; offset++) {
        const crossColor = HOLDS[(caseIndex + offset) % HOLDS.length]!;
        const req: Omit<WorkerRequest, "id"> = { ...settings, crossColor, excludedSlots: [], kind: "state", value: state };
        const base = await solve(req);
        const notOffered = base.status.startsWith("not-attempted") ? base.status : "no-offer-base";
        let alt: Attempt = { status: notOffered }, same: Attempt = { status: notOffered };
        if (base.result) {
          const original = base.result;
          base.status = isVerifiedOpeningCandidate(original, state, crossColor, "cross", { ...verifyOptions, lastLayer: "auto" }) ? "verified" : "invalid";
          if (base.status === "verified") {
            const requested = alternativeOpening(original);
            alt = await solve({ ...req, opening: requested });
            if (alt.result) alt.status = !isVerifiedOpeningCandidate(alt.result, state, crossColor, requested, { ...verifyOptions, lastLayer: "auto" }) ? "invalid" : sameSolutionSequence(original, alt.result) ? identicalStatus(alt.result) : "verified-distinct";
            const order = sameOpeningSlotOrder(original, crossColor);
            same = { status: "no-offer" };
            if (order) {
              same = await solve({ ...req, f2lSlotOrder: order });
              if (same.result) same.status = isVerifiedSameOpeningCandidate(original, same.result, state, crossColor, "cross", { ...verifyOptions, lastLayer: "auto" }, order)
                ? alt.status === "verified-distinct" && alt.result && sameSolutionSequence(alt.result, same.result) ? "identical-other" : "verified-distinct"
                : isVerifiedOpeningCandidate(same.result, state, crossColor, "cross", { ...verifyOptions, lastLayer: "auto" }) && sameSolutionSequence(original, same.result) ? identicalStatus(same.result) : "invalid";
            }
          }
        }
        const row = { case: group + "-" + (index + 1), scramble, crossColor, base: report(base, state, crossColor), alternative: report(alt, state, crossColor), sameOpening: report(same, state, crossColor) };
        rows.push(row);
        console.log("SOLVER_COMPARISON_PILOT_ROW " + JSON.stringify(row));
      }
    }
    const timeSummary = (values: number[]) => {
      const times = values.slice().sort((a,b) => a-b);
      const middle = Math.floor(times.length / 2);
      return { count: times.length, medianSeconds: times.length ? times.length % 2 ? times[middle] : (times[middle-1]! + times[middle]!) / 2 : null, maxSeconds: times.at(-1) ?? null };
    };
    const keys = ["turns", "throughF2l", "afterF2l", "rotations"] as const;
    type ExtraLane = "alternative" | "sameOpening";
    const pairedDelta = (row: Row, lane: ExtraLane) => {
      const base = row.base.metrics, candidate = row[lane].metrics;
      if (row[lane].status !== "verified-distinct" || !base || !candidate) return null;
      return Object.fromEntries(keys.map(key => [key, candidate[key] == null || base[key] == null ? null : candidate[key]! - base[key]!]));
    };
    const summary = (scope: Row[], denominator: number, lane: "base" | ExtraLane, includePairs: boolean) => {
      const items = scope.map(row => row[lane]);
      const times = items.flatMap(r => r.seconds == null ? [] : [r.seconds]);
      const pairedDistinct = lane === "base" ? [] : scope.flatMap(row => {
        const deltas = pairedDelta(row, lane);
        return deltas ? [{ case: row.case, crossColor: row.crossColor, deltas }] : [];
      });
      const pairedMetrics = Object.fromEntries(keys.map(key => {
        const values = pairedDistinct.flatMap(r => r.deltas[key] == null ? [] : [r.deltas[key]!]);
        return [key, { count: values.length, fewer: values.filter(x => x < 0).length, equal: values.filter(x => x === 0).length, more: values.filter(x => x > 0).length,
          meanDelta: values.length ? values.reduce((sum, x) => sum + x, 0) / values.length : null }];
      }));
      return { denominator, observed: items.length, attempts: times.length, statuses: Object.fromEntries([...new Set(items.map(r => r.status))].map(s => [s, items.filter(r => r.status === s).length])), attemptWallTime: timeSummary(times),
        verifiedWallTime: timeSummary(items.flatMap(r => r.metrics && r.seconds != null ? [r.seconds] : [])),
        pairedDistinctCount: pairedDistinct.length, pairedMetrics, ...(includePairs && { pairedDistinct }) };
    };
    const controls = [
      { case: "random-4", alternative: { turns: 1, throughF2l: -5, afterF2l: 6, rotations: 0 }, sameOpening: { turns: -1, throughF2l: -1, afterF2l: 0, rotations: -2 } },
      { case: "random-6", alternative: { turns: -16, throughF2l: -5, afterF2l: -11, rotations: 2 }, sameOpening: { turns: -9, throughF2l: -1, afterF2l: -8, rotations: 2 } },
    ].map(expected => {
      const row = rows.find(r => r.case === expected.case && r.crossColor === "U");
      const observed = { alternative: row ? pairedDelta(row, "alternative") : null, sameOpening: row ? pairedDelta(row, "sameOpening") : null };
      const match = (["alternative", "sameOpening"] as const).every(lane => keys.every(key => observed[lane]?.[key] === expected[lane][key]));
      return { case: expected.case, crossColor: "U", expected, observed, match };
    });
    console.log("SOLVER_COMPARISON_PILOT_CONTROLS " + JSON.stringify(controls));
    for (const crossColor of HOLDS) {
      const scope = rows.filter(row => row.crossColor === crossColor);
      console.log("SOLVER_COMPARISON_PILOT_HOLD " + JSON.stringify({ crossColor, base: summary(scope, 11, "base", true), alternative: summary(scope, 11, "alternative", true), sameOpening: summary(scope, 11, "sameOpening", true) }));
      expect(scope).toHaveLength(11);
    }
    const complete = !failedInitialization && rows.length === 66 && !rows.some(row => [row.base, row.alternative, row.sameOpening].some(a => a.status.startsWith("not-attempted")));
    console.log("SOLVER_COMPARISON_PILOT_SUMMARY " + JSON.stringify({ complete, independentScrambles: 11, repeatedMeasures: 66, controlsMatched: controls.every(c => c.match), base: summary(rows, 66, "base", false), alternative: summary(rows, 66, "alternative", false), sameOpening: summary(rows, 66, "sameOpening", false) }));
    expect(rows).toHaveLength(66);
    expect(new Set(rows.map(row => row.case + ":" + row.crossColor)).size).toBe(66);
    expect(complete, "Pilot incomplete; no claim of full measurement").toBe(true);
  } finally { stop(); }
}, 420_000);
