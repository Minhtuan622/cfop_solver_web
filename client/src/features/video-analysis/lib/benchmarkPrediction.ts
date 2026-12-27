import { z } from "zod";
import { applyFastMoves, isSolvedAnyOrientation } from "@/lib/fastCube";
import { solveStartState, videoReconstructionSchema, type VideoLabel, type VideoReconstruction } from "./reconstruction";
import { scoreMissingPrediction, scoreReconstruction, type ReconstructionScore } from "./reconstructionMetrics";

/** Metadata riêng của công cụ benchmark, không đổi schema phiên dựng/lịch sử của người dùng. */
export const benchmarkMetadataSchema = z.object({
  mode: z.enum(["blind", "known"]),
  frame: z.enum(["solved-end-relative", "wca"]),
  status: z.enum(["complete", "failed", "cancelled"]),
  startMs: z.number().finite().nonnegative().nullable(),
  endMs: z.number().finite().nonnegative().nullable(),
  lostFrames: z.number().int().nonnegative().nullable(),
  reason: z.string().optional(),
});

export const benchmarkPredictionSchema = videoReconstructionSchema.extend({
  benchmark: benchmarkMetadataSchema.optional(),
  frozenInput: z.object({
    manifestSha256: z.string().regex(/^[a-f0-9]{64}$/),
    labelSha256: z.string().regex(/^[a-f0-9]{64}$/),
    videoSha256: z.string().regex(/^[a-f0-9]{64}$/),
  }).optional(),
});

export type BenchmarkPrediction = z.infer<typeof benchmarkPredictionSchema>;
export type BenchmarkMode = "blind" | "known";

type EngineOutput = {
  moves: VideoReconstruction["moves"];
  lostFrames: number;
  scramble?: string;
  failure?: string;
};

export type KnownInput = { scramble: string; inspection: string };

/** Temporal evidence must be ordered and within the decoder's sampled clip.
 * Adjacent and point marks are allowed; they do not prove movement duration. */
export function benchmarkTimelineValid(moves: readonly VideoReconstruction["moves"][number][], video?: VideoLabel["video"]): boolean {
  let previousEnd = 0;
  if (video && (!Number.isFinite(video.fps) || video.fps <= 0 || !Number.isFinite(video.durationMs) || video.durationMs < 0)) return false;
  const frameCount = video ? Math.round(video.durationMs * video.fps / 1000) : 0;
  const maxEnd = video ? Math.ceil(Math.max(video.durationMs, frameCount * 1000 / video.fps)) : Infinity;
  return moves.every(move => {
    const valid = Number.isFinite(move.startMs) && Number.isFinite(move.endMs)
      && move.startMs >= previousEnd && move.endMs >= move.startMs && move.endMs <= maxEnd;
    previousEnd = move.endMs;
    return valid;
  });
}


/** Blind: không nhận đáp án vào hàm này. Hướng cầm rỗng là hệ toạ độ tương đối cuối video, không phải dự đoán hướng WCA. */
export function enginePrediction(mode: "blind", result: EngineOutput): BenchmarkPrediction;
export function enginePrediction(mode: "known", result: EngineOutput, input: KnownInput): BenchmarkPrediction;
export function enginePrediction(mode: BenchmarkMode, result: EngineOutput, input?: KnownInput): BenchmarkPrediction {
  const success = !result.failure && result.moves.length > 0 && (mode === "known" || typeof result.scramble === "string");
  return {
    version: 1,
    scramble: mode === "blind" ? result.scramble ?? "" : input!.scramble,
    inspection: mode === "blind" ? "" : input!.inspection,
    producer: "engine",
    moves: result.moves,
    benchmark: {
      mode,
      frame: mode === "blind" ? "solved-end-relative" : "wca",
      status: success ? "complete" : "failed",
      startMs: result.moves[0]?.startMs ?? null,
      endMs: result.moves.at(-1)?.endMs ?? null,
      lostFrames: result.lostFrames,
      ...(success ? {} : { reason: result.failure ?? "no-moves" }),
    },
  };
}

/** Known reconstruction receives the exact labelled input in the WCA frame.
 * Its artifact must describe that same input and completed timeline. */
export function knownBenchmarkMetadataValid(prediction: BenchmarkPrediction, label: VideoLabel): boolean {
  const meta = prediction.benchmark;
  return meta?.mode === "known" && meta.frame === "wca" && meta.status === "complete"
    && prediction.moves.length > 0 && meta.startMs === prediction.moves[0]?.startMs
    && meta.endMs === prediction.moves.at(-1)?.endMs
    && prediction.scramble === label.scramble && prediction.inspection === label.inspection;
}

/** Không dùng dự đoán từ lần chạy cũ nếu video chưa được xử lý, bị huỷ hoặc bị lỗi đọc. */
export function unavailablePrediction(mode: BenchmarkMode, status: "failed" | "cancelled", reason: string): BenchmarkPrediction {
  return {
    version: 1,
    scramble: "",
    inspection: "",
    producer: "engine",
    moves: [],
    benchmark: { mode, frame: mode === "blind" ? "solved-end-relative" : "wca", status, startMs: null, endMs: null, lostFrames: null, reason },
  };
}

export type BlindDiagnostics = {
  /** Khớp trạng thái ban đầu; màu mù được đổi tên theo tâm ở trạng thái cuối của đáp án, không tìm cách gán có điểm cao nhất. */
  startStateCorrect: boolean;
  startOrientationCorrect: boolean;
  /** Kết quả giải độc lập, bắt đầu từ scramble/hướng thật; không dùng scramble suy ngược của engine. */
  solvesFromTruth: boolean;
  startErrorMs: number | null;
  endErrorMs: number | null;
  /** Tỷ lệ move có confidence trên ngưỡng chỉ là chẩn đoán, không phải xác suất đúng. */
  confidentMoveRate: number | null;
  /** Chỉ những move khớp có thể gán vào đúng một phase theo đáp án; không dự đoán phase/case mới. */
  phases: Array<{ name: string; truthMoves: number; matchedTruthMoves: number; confidentMoveRate: number | null; endErrorMs: number | null }>;
};

const FACE_NAMES = "URFDLB";
const CENTERS = [4, 13, 22, 31, 40, 49];
const centersOf = (state: string) => CENTERS.map(index => state[index]).join("");
const errorMs = (actual: number | null, truth?: number) => actual === null || truth === undefined ? null : Math.abs(actual - truth);

/** Blind đặt tên màu theo vị trí sáu tâm lúc khối đã giải xong. Các ký hiệu move vẫn ở hệ trục không gian của video.
 * Đổi tên màu, không xoay các vị trí và không sửa từng move theo đáp án. Khớp start state là kiểm tra độc lập
 * đối với engine, không phải bằng chứng rằng mọi move đều đúng (chuỗi nghịch đảo tự giải được theo định nghĩa).
 */
export function scoreBlindPrediction(prediction: BenchmarkPrediction, label: VideoLabel, flagThreshold: number): { score: ReconstructionScore; diagnostics: BlindDiagnostics } {
  const metadata = prediction.benchmark;
  const unavailable = metadata?.mode !== "blind" || metadata.frame !== "solved-end-relative" || metadata.status !== "complete" || !prediction.moves.length || !benchmarkTimelineValid(prediction.moves, label.video);
  if (unavailable) return {
    score: scoreMissingPrediction(label),
    diagnostics: { startStateCorrect: false, startOrientationCorrect: false, solvesFromTruth: false, startErrorMs: null, endErrorMs: null, confidentMoveRate: null, phases: [] },
  };
  const score = scoreReconstruction(prediction, label, { flagThreshold });
  const truthStart = solveStartState(label.scramble, label.inspection);
  const truthEnd = applyFastMoves(truthStart, label.moves.map(move => move.move).join(" "));
  let startStateCorrect = false;
  let startOrientationCorrect = false;
  let solvesFromTruth = false;
  try {
    // The six centres of the independently labelled final solved pose fix the relabelling uniquely.
    if (isSolvedAnyOrientation(truthEnd)) {
      const colorMap = centersOf(truthEnd);
      solvesFromTruth = isSolvedAnyOrientation(applyFastMoves(truthStart, prediction.moves.map(move => move.move).join(" ")));
      const inferredStart = solveStartState(prediction.scramble, prediction.inspection);
      const normalized = [...inferredStart].map(letter => colorMap[FACE_NAMES.indexOf(letter)]).join("");
      startStateCorrect = normalized === truthStart;
      startOrientationCorrect = centersOf(normalized) === centersOf(truthStart);
    }
  } catch {
    // Không chấm đúng khi scramble đoán chứa nước không hợp lệ.
  }
  const phases: BlindDiagnostics["phases"] = label.phases.map(phase => {
    const matched = new Set<number>();
    const predicted = new Set<number>();
    let boundary: number | null = null;
    for (const op of score.ops) {
      if (op.kind !== "match" && op.kind !== "equivalent") continue;
      const truthIndexes = op.kind === "match" ? [op.truth] : op.truth;
      const predictedIndexes = op.kind === "match" ? [op.predicted] : op.predicted;
      // A block spanning two phases or cancelling without predicted moves cannot establish their timing.
      if (!truthIndexes.length || !predictedIndexes.length || !truthIndexes.every(index => index >= phase.from && index < phase.to)) continue;
      truthIndexes.forEach(index => matched.add(index));
      predictedIndexes.forEach(index => predicted.add(index));
      if (truthIndexes.includes(phase.to - 1)) boundary = Math.max(...predictedIndexes.map(index => prediction.moves[index].endMs));
    }
    return {
      name: phase.name,
      truthMoves: phase.to - phase.from,
      matchedTruthMoves: matched.size,
      confidentMoveRate: predicted.size ? [...predicted].filter(index => prediction.moves[index].confidence >= flagThreshold).length / predicted.size : null,
      endErrorMs: errorMs(boundary, label.moves[phase.to - 1]?.endMs),
    };
  });
  return {
    score: { ...score, inspectionCorrect: startOrientationCorrect, solves: solvesFromTruth },
    diagnostics: {
      startStateCorrect,
      startOrientationCorrect,
      solvesFromTruth,
      startErrorMs: errorMs(metadata.startMs, label.moves[0]?.startMs),
      endErrorMs: errorMs(metadata.endMs, label.moves.at(-1)?.endMs),
      confidentMoveRate: prediction.moves.filter(move => move.confidence >= flagThreshold).length / prediction.moves.length,
      phases,
    },
  };
}
