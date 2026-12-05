import { z } from "zod";
import { applyFastMoves, isSolvedAnyOrientation, stateFromScramble } from "@/lib/fastCube";

/**
 * Quy ước khung toạ độ: scramble áp lên khối ở hướng WCA (trắng trên, xanh lá trước).
 * `inspection` là các nước xoay cả khối đưa khối từ hướng WCA về hướng cầm lúc bắt đầu giải
 * (thường `z2`: trắng xuống dưới, xanh lá vẫn ở trước). `moves` tính từ hướng cầm đó, giống quy ước
 * reconstruction của cộng đồng (reco.nz).
 */
export const MOVE_TOKEN_PATTERN = /^[URFDLBMESxyzurfdlb](?:2|')?$/;
const ROTATION_SEQUENCE_PATTERN = /^(?:[xyz](?:2|')?(?: [xyz](?:2|')?)*)?$/;
const LABEL_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

const moveToken = z.string().regex(MOVE_TOKEN_PATTERN);
const milliseconds = z.number().finite().nonnegative();

export const reconstructedMoveSchema = z
  .object({ move: moveToken, startMs: milliseconds, endMs: milliseconds, confidence: z.number().min(0).max(1) })
  .refine(move => move.endMs >= move.startMs, { message: "endMs must not be before startMs" });

/** Kết quả dựng lại một lượt giải từ video: do engine tự nhận diện hoặc người dùng dựng tay. */
export const videoReconstructionSchema = z.object({
  version: z.literal(1),
  scramble: z.string(),
  inspection: z.string().regex(ROTATION_SEQUENCE_PATTERN),
  moves: z.array(reconstructedMoveSchema),
  producer: z.enum(["engine", "manual"]),
});

export const labelMoveSchema = z
  .object({ move: moveToken, startMs: milliseconds.optional(), endMs: milliseconds.optional() })
  .refine(move => move.startMs === undefined || move.endMs === undefined || move.endMs >= move.startMs, {
    message: "endMs must not be before startMs",
  });

/** Đáp án của một video test. Video tổng hợp có thời điểm từng move; video tự quay theo kịch bản thì không. */
export const videoLabelSchema = z.object({
  version: z.literal(1),
  id: z.string().regex(LABEL_ID_PATTERN),
  source: z.enum(["synthetic", "recorded"]),
  scramble: z.string(),
  inspection: z.string().regex(ROTATION_SEQUENCE_PATTERN),
  moves: z.array(labelMoveSchema),
  phases: z.array(
    z.object({ name: z.string().min(1), from: z.number().int().nonnegative(), to: z.number().int().nonnegative() })
  ),
  video: z
    .object({
      file: z.string().min(1),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      fps: z.number().positive(),
      durationMs: milliseconds,
    })
    .optional(),
  render: z.record(z.string(), z.unknown()).optional(),
});

export type ReconstructedMove = z.infer<typeof reconstructedMoveSchema>;
export type VideoReconstruction = z.infer<typeof videoReconstructionSchema>;
export type LabelMove = z.infer<typeof labelMoveSchema>;
export type VideoLabel = z.infer<typeof videoLabelSchema>;

type SolveRecord = { scramble: string; inspection: string; moves: readonly { move: string }[] };

/** Trạng thái lúc bắt đầu giải: scramble theo hướng WCA rồi xoay `inspection`. */
export function solveStartState(scramble: string, inspection: string): string {
  return applyFastMoves(stateFromScramble(scramble), inspection);
}

export type ReconstructionCheck =
  | { valid: true; finalState: string }
  | { valid: false; error: "unsupported" | "unfinished"; finalState?: string };

/** Chuỗi move có đưa trạng thái sau scramble về trạng thái đã giải (ở hướng bất kỳ) hay không. */
export function checkReconstruction(record: SolveRecord): ReconstructionCheck {
  let finalState: string;
  try {
    finalState = applyFastMoves(
      solveStartState(record.scramble, record.inspection),
      record.moves.map(item => item.move).join(" ")
    );
  } catch {
    return { valid: false, error: "unsupported" };
  }
  return isSolvedAnyOrientation(finalState)
    ? { valid: true, finalState }
    : { valid: false, error: "unfinished", finalState };
}

export type LabelProblem =
  | { kind: "unsolved" }
  | { kind: "unsupported" }
  | { kind: "timing"; index: number }
  | { kind: "phases" }
  | { kind: "duration" };

/** Kiểm một đáp án: giải được khối, thời điểm tăng dần không chồng nhau, phase phủ đúng các move, nằm trong video. */
export function findLabelProblems(label: VideoLabel): LabelProblem[] {
  const problems: LabelProblem[] = [];
  const check = checkReconstruction(label);
  if (!check.valid) problems.push({ kind: check.error === "unsupported" ? "unsupported" : "unsolved" });

  label.moves.forEach((move, index) => {
    if (move.startMs === undefined || move.endMs === undefined) return;
    const previous = label.moves[index - 1];
    if (previous?.endMs !== undefined && move.startMs < previous.endMs) problems.push({ kind: "timing", index });
  });

  let expectedFrom = 0;
  for (const phase of label.phases) {
    if (phase.from !== expectedFrom || phase.to < phase.from) {
      problems.push({ kind: "phases" });
      break;
    }
    expectedFrom = phase.to;
  }
  if (label.phases.length > 0 && expectedFrom !== label.moves.length) problems.push({ kind: "phases" });

  const lastEnd = label.moves.at(-1)?.endMs;
  if (label.video && lastEnd !== undefined && lastEnd > label.video.durationMs) problems.push({ kind: "duration" });
  return problems;
}
