import { describe, expect, it } from "vitest";
import { applyNxnMoves, nxnStateFromScramble } from "@/lib/nxnCube";
import { FOUR_SOLVED_STATE, fourColorCountsMatch, solveFourByFourState } from "./fourByFourState";

describe("solveFourByFourState", () => {
  it("giải trạng thái tô màu từ scramble và setup tái tạo đúng trạng thái đó", async () => {
    const state = nxnStateFromScramble(4, "R U R' F2 Rw U2 Fw' D L2 Uw B' Rw2 U F'");
    expect(fourColorCountsMatch(state)).toBe(true);
    const result = await solveFourByFourState(state);
    expect(applyNxnMoves(4, FOUR_SOLVED_STATE, result.setup)).toBe(state);
    const after = applyNxnMoves(4, state, result.solution);
    expect(after).toBe(FOUR_SOLVED_STATE);
  }, 60_000);

  it("khối đã giải không cần nước đi", async () => {
    const result = await solveFourByFourState(FOUR_SOLVED_STATE);
    expect(result.solution).toBe("");
  });

  it("báo invalid-state khi sai số màu", async () => {
    const bad = "R" + FOUR_SOLVED_STATE.slice(1);
    expect(fourColorCountsMatch(bad)).toBe(false);
    await expect(solveFourByFourState(bad)).rejects.toMatchObject({ code: "invalid-state" });
  });

  it("báo invalid-state khi đủ màu nhưng góc bị vặn", async () => {
    const chars = FOUR_SOLVED_STATE.split("");
    // Đổi hai nhãn dán của cùng một góc (U ở 15, R ở 16) -> vẫn đủ 16 mỗi màu nhưng không hợp lệ.
    [chars[15], chars[16]] = [chars[16]!, chars[15]!];
    await expect(solveFourByFourState(chars.join(""))).rejects.toMatchObject({ code: "invalid-state" });
  });
});

describe("solveFourByFourState với Yau và Hoya", () => {
  it.each(["yau", "hoya", "bld"] as const)("giải trạng thái xáo bằng %s", async method => {
    const state = applyNxnMoves(4, FOUR_SOLVED_STATE, "R U R' F2 Rw U2 Fw' D L2 Uw B' Rw2 U F'");
    const result = await solveFourByFourState(state, method);
    expect(applyNxnMoves(4, state, result.solution)).toBe(FOUR_SOLVED_STATE);
    expect(result.phases.some(phase => phase.name.startsWith(method))).toBe(true);
  }, 120_000);
});
