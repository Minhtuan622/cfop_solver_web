import type { SolveHistoryEntry } from "@/lib/solveHistory";
import {
  analyzeSolve,
  identifySolveCases,
  type LastLayerCase,
  type SolveAnalysis,
  type SolveCases,
} from "./solveAnalysis";
import { canonicalTimedMoves, deriveMarks } from "./solveMarks";

/** Chỉ xét N lượt gần nhất để điểm yếu phản ánh trình độ hiện tại. */
export const WEAK_CASE_WINDOW = 150;
/** Một case cần ít nhất ngần này mẫu mới được coi là "yếu" (tránh kết luận từ một lần ngẫu nhiên). */
export const WEAK_CASE_MIN_SAMPLES = 2;
/** Case chậm hơn mức nền của cả họ (OLL hoặc PLL) từ ngần này lần… */
export const WEAK_CASE_MIN_RATIO = 1.3;
/** …và chậm hơn ít nhất ngần này mili giây, để không bắt lỗi vặt ở case vốn nhanh. */
export const WEAK_CASE_MIN_EXCESS_MS = 400;
export const WEAK_CASE_LIMIT = 6;

export type WeakCaseFamily = "oll" | "pll";

export type CaseSample = {
  family: WeakCaseFamily;
  id: string;
  name: string;
  /** Nhận diện + thực hiện công thức của riêng pha đó. */
  ms: number;
};

export type WeakCase = {
  family: WeakCaseFamily;
  id: string;
  name: string;
  samples: number;
  medianMs: number;
  baselineMs: number;
  ratio: number;
  excessMs: number;
  score: number;
};

function median(values: readonly number[]) {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Lấy thời gian từng pha OLL/PLL của một lượt giải đã nhận diện được case.
 * Pha "skip" hoặc không nhận diện được thì bỏ qua, vì không đo được công thức nào.
 */
export function samplesFromSolve(cases: SolveCases, analysis: SolveAnalysis): CaseSample[] {
  const samples: CaseSample[] = [];
  const add = (family: WeakCaseFamily, found: SolveCases["oll"]) => {
    if (!found || found === "skip") return;
    const phase = analysis.phases.find(item => item.phase === family.toUpperCase());
    if (!phase || phase.turns < 2) return;
    samples.push({ family, id: found.id, name: found.name, ms: (phase.recognitionMs ?? 0) + phase.executionMs });
  };
  add("oll", cases.oll);
  add("pll", cases.pll);
  return samples;
}

/**
 * Tìm các case làm bạn chậm nhất.
 * 1. Mức nền của mỗi họ = trung vị mọi mẫu của họ đó (OLL riêng, PLL riêng).
 * 2. Mỗi case có từ WEAK_CASE_MIN_SAMPLES mẫu trở lên được lấy trung vị thời gian của riêng nó.
 * 3. Case yếu nếu chậm gấp WEAK_CASE_MIN_RATIO lần mức nền VÀ hơn mức nền ít nhất WEAK_CASE_MIN_EXCESS_MS.
 * 4. Xếp theo thời gian bị mất: phần chậm hơn nền × số lần gặp (tối đa 5), nên case hay gặp và chậm lên đầu.
 */
export function detectWeakCases(samples: readonly CaseSample[], limit = WEAK_CASE_LIMIT): WeakCase[] {
  const result: WeakCase[] = [];
  for (const family of ["oll", "pll"] as const) {
    const ofFamily = samples.filter(sample => sample.family === family);
    if (ofFamily.length < WEAK_CASE_MIN_SAMPLES * 2) continue;
    const baselineMs = median(ofFamily.map(sample => sample.ms));
    const byCase = new Map<string, CaseSample[]>();
    for (const sample of ofFamily) byCase.set(sample.id, [...(byCase.get(sample.id) ?? []), sample]);
    for (const [id, group] of byCase) {
      if (group.length < WEAK_CASE_MIN_SAMPLES) continue;
      const medianMs = median(group.map(sample => sample.ms));
      const excessMs = medianMs - baselineMs;
      const ratio = baselineMs > 0 ? medianMs / baselineMs : 0;
      if (ratio < WEAK_CASE_MIN_RATIO || excessMs < WEAK_CASE_MIN_EXCESS_MS) continue;
      result.push({
        family,
        id,
        name: group[0].name,
        samples: group.length,
        medianMs: Math.round(medianMs),
        baselineMs: Math.round(baselineMs),
        ratio,
        excessMs: Math.round(excessMs),
        score: excessMs * Math.min(group.length, 5),
      });
    }
  }
  return result.sort((left, right) => right.score - left.score).slice(0, limit);
}

/** Quét các lượt giải 3×3 có ghi thời gian từng nước (Smart Cube) rồi gom mẫu OLL/PLL. */
export function collectCaseSamples(
  entries: readonly SolveHistoryEntry[],
  catalog: { oll: readonly LastLayerCase[]; pll: readonly LastLayerCase[] }
): CaseSample[] {
  const recent = [...entries]
    .filter(entry => entry.source !== "video" && entry.inputKind === "scramble" && entry.penalty !== "DNF" && entry.moveTimes?.length && entry.solution.trim())
    .sort((left, right) => right.createdAt - left.createdAt)
    .slice(0, WEAK_CASE_WINDOW);
  const samples: CaseSample[] = [];
  for (const entry of recent) {
    try {
      const tokens = entry.solution.trim().split(/\s+/);
      if (tokens.length !== entry.moveTimes!.length) continue;
      const moves = canonicalTimedMoves(tokens);
      if (!moves) continue;
      const marks = deriveMarks(entry.input, moves);
      // Recommendations from a recorded trace need replay-qualified CFOP
      // boundaries. Manual split fallback remains useful for a single solve's
      // analysis, but cannot prove an identified case was fully executed.
      if (!marks) continue;
      const analysis = analyzeSolve({ moves, moveTimes: entry.moveTimes!, phaseSplits: entry.phaseSplits, marks });
      if (!analysis) continue;
      samples.push(...samplesFromSolve(identifySolveCases(entry.input, moves, analysis, catalog), analysis));
    } catch {
      // Lượt giải hỏng dữ liệu thì bỏ qua, không làm hỏng cả bảng phân tích.
    }
  }
  return samples;
}
