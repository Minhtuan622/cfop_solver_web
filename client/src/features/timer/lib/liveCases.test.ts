import { describe, expect, it } from "vitest";
import { CFOP_CATALOG } from "@/features/cfop/lib/cfopCatalog";
import { applyFastMoves, invertAlgorithm, SOLVED_FAST_STATE, stateFromScramble } from "@/lib/fastCube";
import { liveCaseProgress, type LiveCatalog } from "./liveCases";
import { isCrossSolved, solvedPairCount } from "./solveMarks";

const catalog: LiveCatalog = {
  oll: CFOP_CATALOG.filter(item => item.family === "oll") as LiveCatalog["oll"],
  pll: CFOP_CATALOG.filter(item => item.family === "pll") as LiveCatalog["pll"],
};

// Một số công thức trong danh mục dùng xoay cube hoặc chuyển tâm; chỉ kiểm các công thức giữ nguyên cross và F2L.
const preservesF2L = (algorithm: string) => {
  try {
    const state = applyFastMoves(SOLVED_FAST_STATE, algorithm);
    return isCrossSolved(state) && solvedPairCount(state) === 4;
  } catch {
    return false;
  }
};
const pureOll = catalog.oll.filter(item => preservesF2L(item.algorithm));
const purePll = catalog.pll.filter(item => preservesF2L(item.algorithm));

describe("liveCaseProgress", () => {
  it("chưa nhập nước nào và scramble xáo trộn: chưa có cross", () => {
    const progress = liveCaseProgress(stateFromScramble("R U F' D2 L B"), [], catalog);
    expect(progress?.cross).toBe(false);
    expect(progress?.pairs).toBe(0);
    expect(progress?.suggestion).toBeNull();
  });

  it("cube chỉ lệch một lớp U: cross và F2L xong, OLL skip, PLL skip, coi như đã giải", () => {
    const progress = liveCaseProgress(stateFromScramble("U"), [], catalog);
    expect(progress).toMatchObject({ cross: true, pairs: 4, oll: null, oriented: true, pll: null, solved: true, suggestion: null });
  });

  it("nước nhập tiếp được tính vào trạng thái: scramble U rồi nhập U' thì đã giải", () => {
    const progress = liveCaseProgress(stateFromScramble("U"), ["U'"], catalog);
    expect(progress?.solved).toBe(true);
  });

  it("có đủ công thức giữ nguyên F2L để kiểm (tránh test rỗng)", () => {
    expect(pureOll.length).toBeGreaterThanOrEqual(15);
    expect(purePll.length).toBeGreaterThanOrEqual(10);
  });

  it("nước không hỗ trợ hoặc trạng thái thiếu thì trả null thay vì ném lỗi", () => {
    expect(liveCaseProgress(SOLVED_FAST_STATE, ["Q2"], catalog)).toBeNull();
    expect(liveCaseProgress("", [], catalog)).toBeNull();
  });

  it.each([["y"], ["y'"], ["x2"], ["z2"], ["x"], ["d"], ["U", "y'"], ["M"], ["r"]])(
    "xoay khối hay nước làm đổi tâm (%s) không làm mất nhận diện",
    (...moves) => {
      // Khối lệch đúng nghịch đảo các nước đó: nhập chúng vào phải thấy đã giải.
      const start = applyFastMoves(SOLVED_FAST_STATE, invertAlgorithm(moves.join(" ")));
      expect(liveCaseProgress(start, moves, catalog)).toMatchObject({ cross: true, pairs: 4, solved: true });
    }
  );

  it("nhập y giữa lời giải vẫn nhận ra case OLL và gợi ý đúng theo thế cầm mới", () => {
    const start = stateFromScramble(invertAlgorithm(pureOll[0].algorithm));
    const progress = liveCaseProgress(start, ["y"], catalog);
    expect(progress?.oll).not.toBeNull();
    const after = applyFastMoves(start, ["y", ...progress!.suggestion!.moves].join(" "));
    expect(new Set(after.slice(0, 9)).size).toBe(1);
  });

  it.each(pureOll.slice(0, 20).map(item => [item.name, item] as const))(
    "nhận diện %s khi cross và F2L đã xong, gợi ý công thức đưa về OLL xong",
    (_name, item) => {
      // Trạng thái trước khi làm OLL = nghịch đảo công thức áp lên cube đã giải.
      const scramble = invertAlgorithm(item.algorithm);
      const progress = liveCaseProgress(stateFromScramble(scramble), [], catalog);
      expect(progress?.cross).toBe(true);
      expect(progress?.pairs).toBe(4);
      expect(progress?.oriented).toBe(false);
      expect(progress?.oll).not.toBeNull();
      expect(progress?.suggestion?.family).toBe("oll");
      const after = applyFastMoves(stateFromScramble(scramble), progress!.suggestion!.moves.join(" "));
      // Sau gợi ý, mặt U cùng màu (OLL xong).
      expect([0, 1, 2, 3, 4, 5, 6, 7, 8].every(index => after[index] === "U")).toBe(true);
    }
  );

  it.each(purePll.slice(0, 12).map(item => [item.name, item] as const))(
    "nhận diện %s khi OLL đã xong, gợi ý công thức giải xong cube",
    (_name, item) => {
      const scramble = invertAlgorithm(item.algorithm);
      const progress = liveCaseProgress(stateFromScramble(scramble), [], catalog);
      expect(progress?.oriented).toBe(true);
      expect(progress?.pll).not.toBeNull();
      expect(progress?.suggestion?.family).toBe("pll");
      const after = applyFastMoves(stateFromScramble(scramble), progress!.suggestion!.moves.join(" "));
      expect(after).toBe(SOLVED_FAST_STATE);
    }
  );
});
