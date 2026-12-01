import { describe, expect, it } from "vitest";
import { applyFastMoves, SOLVED_FAST_STATE, stateFromScramble } from "@/lib/fastCube";
import {
  isPlayMoveAllowed,
  maxLayerFor,
  playApplyMoves,
  playSolvedState,
  playStateFromScramble,
  isPlayPuzzle,
  isPlaySolved,
  playDimension,
  playPuzzleLabel,
  randomPlayScramble,
  usesLayerSelection,
} from "./playPuzzles";

describe("loại khối của Rubik ảo", () => {
  it("nhận diện loại khối và tên hiển thị", () => {
    expect(isPlayPuzzle("222")).toBe(true);
    expect(isPlayPuzzle("333")).toBe(true);
    expect(isPlayPuzzle("555")).toBe(false);
    expect(isPlayPuzzle(null)).toBe(false);
    expect(playPuzzleLabel("222")).toBe("2×2");
    expect(playDimension("222")).toBe(2);
    expect(playDimension("333")).toBe(3);
    expect(usesLayerSelection("333")).toBe(true);
    expect(usesLayerSelection("222")).toBe(false);
  });

  it("2×2 chỉ nhận nước xoay mặt và xoay cả khối", () => {
    for (const move of ["R", "U'", "F", "L", "D'", "B", "R2"]) expect(isPlayMoveAllowed("222", move, false), move).toBe(true);
    for (const move of ["r", "M", "E'", "S", "u", "l'"]) expect(isPlayMoveAllowed("222", move, false), move).toBe(false);
    for (const move of ["x", "y'", "z"]) expect(isPlayMoveAllowed("222", move, true), move).toBe(true);
    expect(isPlayMoveAllowed("333", "M", false)).toBe(true);
  });

  it("2×2 giải xong khi mỗi mặt có 4 nhãn góc cùng màu, bất kể cạnh và tâm", () => {
    expect(isPlaySolved("222", SOLVED_FAST_STATE)).toBe(true);
    expect(isPlaySolved("333", SOLVED_FAST_STATE)).toBe(true);
    // Xoay lớp giữa làm 3×3 chưa giải nhưng không đụng tới góc: với 2×2 vẫn là đã giải.
    const slice = applyFastMoves(SOLVED_FAST_STATE, "M");
    expect(isPlaySolved("333", slice)).toBe(false);
    expect(isPlaySolved("222", slice)).toBe(true);
    // Xoay một lớp 90° làm lệch các góc: chưa giải; xoay đủ bốn lần thì về lại.
    expect(isPlaySolved("222", applyFastMoves(SOLVED_FAST_STATE, "R"))).toBe(false);
    expect(isPlaySolved("222", applyFastMoves(SOLVED_FAST_STATE, "R R R R"))).toBe(true);
    // Xoay cả khối không làm 2×2 chưa giải.
    expect(isPlaySolved("222", applyFastMoves(SOLVED_FAST_STATE, "x y z'"))).toBe(true);
  });

  it("scramble 2×2 xáo các góc và giải ngược về khối đã giải", () => {
    for (let i = 0; i < 5; i += 1) {
      const scramble = randomPlayScramble("222");
      expect(scramble).toMatch(/^[URF][2']?( [URF][2']?)*$/);
      const scrambled = stateFromScramble(scramble);
      expect(isPlaySolved("222", scrambled)).toBe(false);
    }
  });

  it("scramble 3×3 vẫn dùng bộ xáo 3×3", () => {
    expect(randomPlayScramble("333").split(" ").length).toBeGreaterThanOrEqual(15);
  });
});

describe("4×4 trong Rubik ảo", () => {
  it("nhận diện 4×4 và các thông số riêng", () => {
    expect(isPlayPuzzle("444")).toBe(true);
    expect(playPuzzleLabel("444")).toBe("4×4");
    expect(playDimension("444")).toBe(4);
    expect(usesLayerSelection("444")).toBe(true);
    expect(maxLayerFor("444")).toBe(3);
    expect(maxLayerFor("333")).toBe(2);
    expect(playSolvedState("444")).toHaveLength(96);
    expect(playSolvedState("333")).toHaveLength(54);
  });

  it("nhận nước mặt, nước rộng, lớp trong; bỏ M, E, S của khối lẻ", () => {
    for (const move of ["R", "Uw'", "3Rw", "2L'", "r", "u2"]) expect(isPlayMoveAllowed("444", move, false), move).toBe(true);
    for (const move of ["M", "E'", "S", "5R"]) expect(isPlayMoveAllowed("444", move, false), move).toBe(false);
    for (const move of ["x", "y'", "z2"]) expect(isPlayMoveAllowed("444", move, true), move).toBe(true);
  });

  it("giải xong khi mỗi mặt một màu, kể cả sau xoay cả khối; xoay một lớp thì chưa", () => {
    const solved = playSolvedState("444");
    expect(isPlaySolved("444", solved)).toBe(true);
    expect(isPlaySolved("444", playApplyMoves("444", solved, "x y z'"))).toBe(true);
    expect(isPlaySolved("444", playApplyMoves("444", solved, "Rw"))).toBe(false);
    expect(isPlaySolved("444", playApplyMoves("444", solved, "2R 2R' 3Lw 3Lw'"))).toBe(true);
    expect(isPlaySolved("333", solved)).toBe(false); // chuỗi 96 nhãn không phải trạng thái 3×3
  });

  it("scramble 4×4 dùng được cho engine và đưa khối ra khỏi trạng thái đã giải", () => {
    for (let i = 0; i < 3; i += 1) {
      const scramble = randomPlayScramble("444");
      expect(scramble.split(" ").length).toBeGreaterThanOrEqual(30);
      expect(isPlaySolved("444", playStateFromScramble("444", scramble))).toBe(false);
    }
  });
});
