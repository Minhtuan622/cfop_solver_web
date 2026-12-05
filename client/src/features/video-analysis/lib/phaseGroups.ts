import type { ReconstructedMove } from "./reconstruction";

export type MoveGroup = { phase: string | null; elapsedMs: number | null; moves: { move: ReconstructedMove; index: number }[] };

/**
 * Chia danh sách move theo giai đoạn CFOP. `splits` là các mốc kết thúc từng giai đoạn tính từ lúc bắt đầu giải;
 * move thuộc giai đoạn đầu tiên có mốc không sớm hơn thời điểm xong của nó. Không có mốc thì gộp thành một nhóm.
 */
export function groupMovesByPhase(
  moves: readonly ReconstructedMove[],
  startMs: number,
  splits: readonly { phase: string; markedAtMs: number; elapsedMs: number }[] | undefined
): MoveGroup[] {
  if (!splits?.length) return moves.length ? [{ phase: null, elapsedMs: null, moves: moves.map((move, index) => ({ move, index })) }] : [];
  const groups: MoveGroup[] = splits.map(split => ({ phase: split.phase, elapsedMs: split.elapsedMs, moves: [] }));
  moves.forEach((move, index) => {
    const at = move.endMs - startMs;
    const target = splits.findIndex(split => at <= split.markedAtMs);
    groups[target === -1 ? groups.length - 1 : target].moves.push({ move, index });
  });
  return groups.filter(group => group.moves.length);
}
