import { applyFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { alignMoveSequences, type AlignmentOp } from "./moveSequence";
import { checkReconstruction, type LabelMove, type VideoLabel, type VideoReconstruction } from "./reconstruction";

/** Move có độ tin cậy dưới ngưỡng này được tô màu nghi ngờ để người dùng soát lại. */
export const DEFAULT_FLAG_THRESHOLD = 0.6;

/** Điểm quyết định sau giai đoạn 2: đạt cả hai thì giữ engine cổ điển. */
export const RECOGNITION_GATE = { accuracy: 0.9, flagRecall: 0.8 } as const;

export type ReconstructionScore = {
  id: string;
  truthMoves: number;
  predictedMoves: number;
  /** Số move phải sửa (thêm, xoá, thay) để chuỗi đoán thành đáp án; cách viết khác có cùng tác dụng (R R ↔ R2) không tính. */
  editDistance: number;
  /** 1 − editDistance / truthMoves, chặn dưới ở 0. */
  accuracy: number;
  exact: boolean;
  flaggedMoves: number;
  /** Số lỗi nằm ở move bị đánh dấu; move bị bỏ sót tính là được đánh dấu nếu move ngay trước hoặc sau nó bị đánh dấu. */
  flaggedErrors: number;
  /** Số move bị đánh dấu mà đúng là có dính lỗi. */
  flaggedWithError: number;
  flagRecall: number | null;
  flagPrecision: number | null;
  /** Độ lệch giữa điểm giữa của move đoán và move đáp án, chỉ với move khớp và đáp án có thời điểm. */
  timingErrorsMs: number[];
  inspectionCorrect: boolean;
  /** Chuỗi đoán có thật sự giải được khối từ scramble của đáp án hay không. */
  solves: boolean;
  ops: AlignmentOp[];
};

export type ScoreSummary = {
  count: number;
  truthMoves: number;
  editDistance: number;
  accuracy: number;
  exactRate: number;
  solveRate: number;
  medianEditsPerSolve: number | null;
  flagRecall: number | null;
  flagPrecision: number | null;
  medianTimingErrorMs: number | null;
  gate: { accuracy: boolean; flagRecall: boolean; passed: boolean };
};

function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function ratio(part: number, whole: number): number | null {
  return whole > 0 ? part / whole : null;
}

function accuracyOf(editDistance: number, truthMoves: number): number {
  if (truthMoves === 0) return editDistance === 0 ? 1 : 0;
  return Math.max(0, 1 - editDistance / truthMoves);
}

function sameOrientation(left: string, right: string): boolean {
  try {
    return applyFastMoves(SOLVED_FAST_STATE, left) === applyFastMoves(SOLVED_FAST_STATE, right);
  } catch {
    return false;
  }
}

type Timed = { startMs?: number; endMs?: number };

/** Điểm giữa khoảng thời gian của một nhóm move; `null` nếu có move thiếu thời điểm. */
function midpointOf(items: readonly Timed[]): number | null {
  if (!items.length || items.some(item => item.startMs === undefined || item.endMs === undefined)) return null;
  return (Math.min(...items.map(item => item.startMs!)) + Math.max(...items.map(item => item.endMs!))) / 2;
}

function predictedIndexes(op: AlignmentOp): number[] {
  if (op.kind === "delete") return [];
  return op.kind === "equivalent" ? op.predicted : [op.predicted];
}

/** Chấm một kết quả dựng lại so với đáp án của cùng video. */
export function scoreReconstruction(
  prediction: VideoReconstruction,
  label: VideoLabel,
  { flagThreshold = DEFAULT_FLAG_THRESHOLD }: { flagThreshold?: number } = {}
): ReconstructionScore {
  const predicted = prediction.moves;
  const truth: readonly LabelMove[] = label.moves;
  const ops = alignMoveSequences(
    predicted.map(item => item.move),
    truth.map(item => item.move)
  );
  const flagged = predicted.map(item => item.confidence < flagThreshold);

  const erroneous = new Set<number>();
  let errors = 0;
  let flaggedErrors = 0;
  const timingErrorsMs: number[] = [];
  let previousPredicted = -1;
  ops.forEach((op, position) => {
    if (op.kind === "match" || op.kind === "equivalent") {
      const predictedItems = op.kind === "match" ? [predicted[op.predicted]] : op.predicted.map(index => predicted[index]);
      const truthItems = op.kind === "match" ? [truth[op.truth]] : op.truth.map(index => truth[index]);
      const predictedMid = midpointOf(predictedItems);
      const truthMid = midpointOf(truthItems);
      if (predictedMid !== null && truthMid !== null) timingErrorsMs.push(Math.abs(predictedMid - truthMid));
    } else if (op.kind === "delete") {
      errors += 1;
      const nextPredicted = ops.slice(position + 1).map(predictedIndexes).find(indexes => indexes.length)?.[0] ?? -1;
      const neighbours = [previousPredicted, nextPredicted].filter(index => index >= 0);
      neighbours.forEach(index => erroneous.add(index));
      if (neighbours.some(index => flagged[index])) flaggedErrors += 1;
    } else {
      errors += 1;
      erroneous.add(op.predicted);
      if (flagged[op.predicted]) flaggedErrors += 1;
    }
    previousPredicted = predictedIndexes(op).at(-1) ?? previousPredicted;
  });

  const flaggedMoves = flagged.filter(Boolean).length;
  const flaggedWithError = flagged.filter((isFlagged, index) => isFlagged && erroneous.has(index)).length;
  return {
    id: label.id,
    truthMoves: truth.length,
    predictedMoves: predicted.length,
    editDistance: errors,
    accuracy: accuracyOf(errors, truth.length),
    exact: errors === 0,
    flaggedMoves,
    flaggedErrors,
    flaggedWithError,
    flagRecall: ratio(flaggedErrors, errors),
    flagPrecision: ratio(flaggedWithError, flaggedMoves),
    timingErrorsMs,
    inspectionCorrect: sameOrientation(prediction.inspection, label.inspection),
    solves: checkReconstruction({ ...prediction, scramble: label.scramble }).valid,
    ops,
  };
}

/** Không có file dự đoán không phải là một dự đoán rỗng hợp lệ. Tính mọi move
 * bị bỏ sót kể cả đoạn tự triệt tiêu; lượt không có move vẫn chịu một lỗi thiếu kết quả. */
export function scoreMissingPrediction(label: VideoLabel): ReconstructionScore {
  const truthMoves = label.moves.length;
  return {
    id: label.id,
    truthMoves,
    predictedMoves: 0,
    editDistance: Math.max(1, truthMoves),
    accuracy: 0,
    exact: false,
    flaggedMoves: 0,
    flaggedErrors: 0,
    flaggedWithError: 0,
    flagRecall: 0,
    flagPrecision: null,
    timingErrorsMs: [],
    inspectionCorrect: false,
    solves: false,
    ops: label.moves.map((_, truth) => ({ kind: "delete", truth })),
  };
}

/** Gộp điểm của cả bộ dữ liệu: độ chính xác tính trên tổng số move, không lấy trung bình từng lượt. */
export function summarizeScores(scores: readonly ReconstructionScore[]): ScoreSummary {
  const sum = (pick: (score: ReconstructionScore) => number) => scores.reduce((total, score) => total + pick(score), 0);
  const truthMoves = sum(score => score.truthMoves);
  const editDistance = sum(score => score.editDistance);
  const accuracy = accuracyOf(editDistance, truthMoves);
  const flagRecall = ratio(
    sum(score => score.flaggedErrors),
    editDistance
  );
  const count = scores.length;
  const accuracyPassed = count > 0 && accuracy >= RECOGNITION_GATE.accuracy;
  const flagRecallPassed = count > 0 && (flagRecall === null || flagRecall >= RECOGNITION_GATE.flagRecall);
  return {
    count,
    truthMoves,
    editDistance,
    accuracy,
    exactRate: count ? scores.filter(score => score.exact).length / count : 0,
    solveRate: count ? scores.filter(score => score.solves).length / count : 0,
    medianEditsPerSolve: median(scores.map(score => score.editDistance)),
    flagRecall,
    flagPrecision: ratio(
      sum(score => score.flaggedWithError),
      sum(score => score.flaggedMoves)
    ),
    medianTimingErrorMs: median(scores.flatMap(score => score.timingErrorsMs)),
    gate: { accuracy: accuracyPassed, flagRecall: flagRecallPassed, passed: accuracyPassed && flagRecallPassed },
  };
}
