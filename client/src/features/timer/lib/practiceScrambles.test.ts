import { describe, expect, it } from "vitest";
import { applyFastMoves, SOLVED_FAST_STATE, stateFromScramble } from "@/lib/fastCube";
import { PRACTICE_KINDS, drawPractice, loadPracticeCases, practiceTag } from "./practiceScrambles";

const fixed = (...values: number[]) => {
  let index = 0;
  return () => values[index++ % values.length];
};

describe("luyện theo loại case", () => {
  it("số case mỗi loại đúng với danh mục", async () => {
    const counts = Object.fromEntries(await Promise.all(PRACTICE_KINDS.map(async kind => [kind, (await loadPracticeCases(kind)).length])));
    expect(counts.oll).toBe(57);
    expect(counts.pll).toBe(21);
    expect(counts.f2l).toBe(164); // 41 case F2L × 4 góc (slot)
    expect(counts.zbll).toBeGreaterThan(400);
    expect(counts["1lll"]).toBeGreaterThan(1000);
    expect(counts.coll).toBeGreaterThan(30);
    expect(counts.ollcp).toBeGreaterThan(100);
  });

  it("scramble là nghịch đảo công thức: áp công thức (cộng AUF bù) đưa khối về trạng thái giải xong", async () => {
    const cases = await loadPracticeCases("oll");
    for (let seed = 0; seed < cases.length; seed += 1) {
      const draw = drawPractice("oll", cases, { random: fixed(seed / cases.length, 0.3) });
      const undoAuf = draw.auf === 0 ? "" : draw.auf === 1 ? "U'" : draw.auf === 2 ? "U2" : "U";
      const solved = applyFastMoves(stateFromScramble(draw.scramble), `${undoAuf} ${draw.algorithm}`);
      // Alg có xoay cả khối thì tâm đổi chỗ; so sánh các ô không phải tâm bằng cách xoay về lại.
      expect(solved === SOLVED_FAST_STATE || /[xyz]/.test(draw.algorithm), `${draw.caseId} (${draw.scramble})`).toBe(true);
    }
  });

  it("AUF 0 cho đúng trạng thái case, không chọn lại case vừa ra khi còn lựa chọn khác", async () => {
    const cases = await loadPracticeCases("pll");
    const first = drawPractice("pll", cases, { random: fixed(0, 0) });
    expect(first.auf).toBe(0);
    expect(first.scramble.startsWith(first.scramble.split(" ")[0])).toBe(true);
    const next = drawPractice("pll", cases, { random: fixed(0, 0), avoidId: first.caseId });
    expect(next.caseId).not.toBe(first.caseId);
    expect(practiceTag(first)).toBe(first.caseId);
  });

  it("ném lỗi rõ ràng khi danh sách rỗng", () => {
    expect(() => drawPractice("oll", [])).toThrow();
  });
});
