import { describe, expect, it } from "vitest";
import { applyNxnMoves, nxnSolvedState, nxnStateFromScramble } from "@/lib/nxnCube";
import { FOUR_SOLVED_STATE, cubeColorCountsMatch, fourColorCountsMatch, solveBigCubeState, solveFiveByFiveState, solveFourByFourState } from "./fourByFourState";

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

describe("solveFiveByFiveState", () => {
  const solved = nxnSolvedState(5);
  const scramble = "R U R' F2 Rw U2 Fw' D L2 Uw B' 3Rw2 U F' 3Uw D2 Lw' B2 R2 U'";

  it.each(["reduction", "yau", "hoya", "bld"] as const)("giải trạng thái 150 nhãn dán bằng %s", async method => {
    const state = applyNxnMoves(5, solved, scramble);
    expect(cubeColorCountsMatch(5, state)).toBe(true);
    const result = await solveFiveByFiveState(state, method);
    expect(applyNxnMoves(5, solved, result.setup)).toBe(state);
    expect(applyNxnMoves(5, state, result.solution)).toBe(solved);
  }, 180_000);

  it("khối đã giải không cần nước đi", async () => {
    expect((await solveFiveByFiveState(solved)).solution).toBe("");
  });

  it("báo invalid-state khi sai số màu hoặc góc bị vặn", async () => {
    const bad = "R" + solved.slice(1);
    expect(cubeColorCountsMatch(5, bad)).toBe(false);
    await expect(solveFiveByFiveState(bad)).rejects.toMatchObject({ code: "invalid-state" });
    const chars = solved.split("");
    [chars[24], chars[25]] = [chars[25]!, chars[24]!];
    await expect(solveFiveByFiveState(chars.join(""))).rejects.toMatchObject({ code: "invalid-state" });
  });
});

describe("solveBigCubeState 6×6", () => {
  const solved = nxnSolvedState(6);
  const scramble = "R U R' F2 Rw U2 Fw' D L2 Uw B' 3Rw2 U F' 3Uw D2 Lw' B2 R2 U'";

  it.each(["reduction", "yau", "hoya", "bld"] as const)("giải trạng thái 216 nhãn dán bằng %s", async method => {
    const state = applyNxnMoves(6, solved, scramble);
    expect(cubeColorCountsMatch(6, state)).toBe(true);
    const result = await solveBigCubeState(6, state, method);
    expect(applyNxnMoves(6, solved, result.setup)).toBe(state);
    expect(applyNxnMoves(6, state, result.solution)).toBe(solved);
  }, 180_000);

  it("khối đã giải không cần nước đi, sai màu hoặc góc bị vặn báo invalid-state", async () => {
    expect((await solveBigCubeState(6, solved)).solution).toBe("");
    const bad = "R" + solved.slice(1);
    await expect(solveBigCubeState(6, bad)).rejects.toMatchObject({ code: "invalid-state" });
    const chars = solved.split("");
    [chars[35], chars[36]] = [chars[36]!, chars[35]!];
    await expect(solveBigCubeState(6, chars.join(""))).rejects.toMatchObject({ code: "invalid-state" });
  });
});

describe("solveBigCubeState 7×7", () => {
  const solved = nxnSolvedState(7);
  const scramble = "R U R' F2 Rw U2 Fw' D L2 Uw B' 3Rw2 U F' 3Uw D2 Lw' B2 R2 U' 2L F2 3Fw 3Lw' Dw2 3Bw";

  it.each(["reduction", "yau", "hoya", "bld"] as const)("giải trạng thái 294 nhãn dán bằng %s", async method => {
    const state = applyNxnMoves(7, solved, scramble);
    expect(cubeColorCountsMatch(7, state)).toBe(true);
    const result = await solveBigCubeState(7, state, method);
    expect(applyNxnMoves(7, solved, result.setup)).toBe(state);
    expect(applyNxnMoves(7, state, result.solution)).toBe(solved);
  }, 180_000);

  it("khối đã giải không cần nước đi, sai màu hoặc cạnh giữa bị lật báo invalid-state", async () => {
    expect((await solveBigCubeState(7, solved)).solution).toBe("");
    const bad = "R" + solved.slice(1);
    await expect(solveBigCubeState(7, bad)).rejects.toMatchObject({ code: "invalid-state" });
    // Đổi hai nhãn dán của cạnh giữa UF (U hàng cuối, cột giữa; F hàng đầu, cột giữa): lật một cạnh giữa.
    const chars = solved.split("");
    const uf = 6 * 7 + 3;
    const fu = 2 * 49 + 3;
    chars[uf] = "F";
    chars[fu] = "U";
    await expect(solveBigCubeState(7, chars.join(""))).rejects.toMatchObject({ code: "invalid-state" });
  });
});
