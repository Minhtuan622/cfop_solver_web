import type { SolverResult } from "@/lib/solverRuntime";

/** Một bước của phần "Làm theo": các nước liên tiếp, vị trí tính như `phase.start/end` của bộ giải. */
export type FollowStep = {
  key: string;
  title: string;
  moves: string[];
  /** Số nước đã đi trước bước này. */
  start: number;
  /** `start + moves.length`. */
  end: number;
};

type PhaseLike = { name: string; moves: readonly string[] };

/** Chia lời giải theo giai đoạn của phương pháp (CFOP: Cross, F2L, OLL, PLL; Roux: FB, SB, CMLL, LSE...), bỏ giai đoạn không có nước. */
export function phaseFollowSteps(
  phases: readonly PhaseLike[],
  titleFor: (name: string) => string
): FollowStep[] {
  const steps: FollowStep[] = [];
  let offset = 0;
  for (const phase of phases) {
    if (phase.moves.length === 0) continue;
    steps.push({
      key: phase.name,
      title: titleFor(phase.name),
      moves: [...phase.moves],
      start: offset,
      end: offset + phase.moves.length,
    });
    offset += phase.moves.length;
  }
  return steps;
}

/** Chia một chuỗi nước dài, không có giai đoạn (ví dụ lời giải ngắn), thành các nhóm nhỏ để làm theo từng nhóm. */
export function chunkFollowSteps(
  moves: readonly string[],
  titleFor: (index: number, total: number) => string,
  size = 7
): FollowStep[] {
  const total = Math.ceil(moves.length / size);
  return Array.from({ length: total }, (_, index) => {
    const start = index * size;
    const slice = moves.slice(start, start + size);
    return {
      key: `chunk-${index}`,
      title: titleFor(index + 1, total),
      moves: [...slice],
      start,
      end: start + slice.length,
    };
  });
}

/** Chỉ số bước chứa vị trí con trỏ; con trỏ 0 (chưa đi nước nào) thuộc bước đầu. */
export function activeFollowStep(steps: readonly FollowStep[], cursor: number): number {
  if (steps.length === 0) return -1;
  if (cursor <= 0) return 0;
  const found = steps.findIndex(step => cursor > step.start && cursor <= step.end);
  return found === -1 ? steps.length - 1 : found;
}

export type FollowSourceResult = Pick<SolverResult, "phases">;
