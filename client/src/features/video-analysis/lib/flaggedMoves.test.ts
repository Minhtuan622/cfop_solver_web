import { describe, expect, it } from "vitest";
import { nextFlaggedIndex } from "./flaggedMoves";

const move = (confidence: number) => ({ move: "R", startMs: 0, endMs: 0, confidence });

describe("nextFlaggedIndex", () => {
  const moves = [move(1), move(0.3), move(1), move(0.5), move(1)];
  it("tìm nước nghi ngờ kế tiếp rồi quay vòng", () => {
    expect(nextFlaggedIndex(moves, -1)).toBe(1);
    expect(nextFlaggedIndex(moves, 1)).toBe(3);
    expect(nextFlaggedIndex(moves, 3)).toBe(1);
  });
  it("trả null khi không có nước nào bị đánh dấu hoặc danh sách rỗng", () => {
    expect(nextFlaggedIndex([move(1), move(0.9)], -1)).toBeNull();
    expect(nextFlaggedIndex([], -1)).toBeNull();
  });
});
