import { describe, expect, it } from "vitest";
import { groupMovesByPhase } from "./phaseGroups";

const move = (name: string, endMs: number) => ({ move: name, startMs: endMs - 50, endMs, confidence: 1 });

describe("groupMovesByPhase", () => {
  const splits = [
    { phase: "Cross", markedAtMs: 1000, elapsedMs: 1000 },
    { phase: "F2L", markedAtMs: 3000, elapsedMs: 2000 },
    { phase: "OLL", markedAtMs: 4000, elapsedMs: 1000 },
    { phase: "PLL", markedAtMs: 5000, elapsedMs: 1000 },
  ];
  it("chia move theo mốc, tính từ lúc bắt đầu giải", () => {
    const moves = [move("R", 1100), move("U", 1500), move("F", 3500), move("U", 4500), move("R", 5100)];
    const groups = groupMovesByPhase(moves, 100, splits);
    expect(groups.map(group => [group.phase, group.moves.map(item => item.index)])).toEqual([
      ["Cross", [0]],
      ["F2L", [1]],
      ["OLL", [2]],
      ["PLL", [3, 4]],
    ]);
  });
  it("bỏ giai đoạn không có move và gộp một nhóm khi không có mốc", () => {
    expect(groupMovesByPhase([move("R", 100)], 0, undefined)).toEqual([{ phase: null, elapsedMs: null, moves: [{ move: move("R", 100), index: 0 }] }]);
    expect(groupMovesByPhase([], 0, undefined)).toEqual([]);
  });
});
