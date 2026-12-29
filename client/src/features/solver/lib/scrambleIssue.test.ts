import { describe, expect, it } from "vitest";
import { scrambledState } from "@/lib/scrambleOrientation";
import { unsupportedMove } from "./scrambleIssue";

function failure(scramble: string) {
  try {
    scrambledState(scramble);
    return null;
  } catch (reason) {
    return unsupportedMove(scramble, (reason as Error).message);
  }
}

describe("unsupportedMove", () => {
  it("chỉ đúng ký hiệu sai và vị trí của nó", () => {
    expect(failure("R U Q' F")).toEqual({ move: "Q'", position: 3 });
    expect(failure("RU R'")).toEqual({ move: "RU", position: 1 });
  });

  it("không đoán gì với lỗi khác hoặc scramble đọc được", () => {
    expect(failure("R U R' U2")).toBeNull();
    expect(unsupportedMove("R U", "Solver timed out")).toBeNull();
  });
});
