import { describe, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { Alg } from "cubing/alg";
import { applyFastMoves, FAST_MOVE_NAMES, SOLVED_FAST_STATE } from "./fastCube";
import {
  applyNxnMoves,
  isNxnSolved,
  nxnMovePerm,
  nxnSolvedState,
  nxnStateFromScramble,
  parseNxnMove,
} from "./nxnCube";

// Bộ sinh số giả ngẫu nhiên có hạt giống để test lặp lại được.
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

describe("nxnCube với N = 3", () => {
  it("khớp từng bảng hoán vị của fastCube cho mọi nước đi", () => {
    for (const name of FAST_MOVE_NAMES) {
      const identity = Array.from({ length: 54 }, (_, i) => String.fromCharCode(0x4e00 + i)).join("");
      const expected = applyFastMoves(identity, name);
      const actual = applyNxnMoves(3, identity, name);
      expect(actual, name).toBe(expected);
    }
  });

  it("khớp fastCube trên các chuỗi nước đi ngẫu nhiên", () => {
    const random = seeded(7);
    const pool = FAST_MOVE_NAMES.filter(name => !/^[xyz]/.test(name) || random() < 0.5);
    for (let run = 0; run < 40; run += 1) {
      const moves = Array.from({ length: 25 }, () => pool[Math.floor(random() * pool.length)]!).join(" ");
      expect(applyNxnMoves(3, SOLVED_FAST_STATE, moves), moves).toBe(applyFastMoves(SOLVED_FAST_STATE, moves));
    }
  });

  it("nhận ký hiệu Rw và 3Rw như nước rộng", () => {
    expect(applyNxnMoves(3, SOLVED_FAST_STATE, "Rw")).toBe(applyNxnMoves(3, SOLVED_FAST_STATE, "r"));
    expect(nxnMovePerm(3, "3Rw")).toBeNull(); // 3 lớp của khối 3×3 là cả khối
    expect(parseNxnMove(3, "Rw2'")).not.toBeNull();
    expect(parseNxnMove(3, "Q")).toBeNull();
    expect(parseNxnMove(4, "M")).toBeNull(); // khối chẵn không có slice giữa
  });
});

describe("nxnCube với N = 2", () => {
  it("nước xoay mặt hoán vị các góc giống 3×3", () => {
    const random = seeded(11);
    const faceMoves = ["U", "U'", "U2", "R", "R'", "R2", "F", "F'", "F2", "D", "D'", "D2", "L", "L'", "L2", "B", "B'", "B2"];
    const cornerOf3 = [0, 2, 6, 8];
    for (let run = 0; run < 30; run += 1) {
      const moves = Array.from({ length: 12 }, () => faceMoves[Math.floor(random() * faceMoves.length)]!).join(" ");
      const small = nxnStateFromScramble(2, moves);
      const big = applyFastMoves(SOLVED_FAST_STATE, moves);
      for (let face = 0; face < 6; face += 1)
        cornerOf3.forEach((sticker, index) => expect(small[face * 4 + index], `${moves} mặt ${face}`).toBe(big[face * 9 + sticker]));
    }
  });
});

const invertToken = (move: string) => (move.endsWith("2") ? move : move.endsWith("'") ? move.slice(0, -1) : `${move}'`);

describe("nxnCube với N = 4", () => {
  const n = 4;

  it("trạng thái đã giải có 96 nhãn và mỗi nước quay đủ 4 lần thì về lại", () => {
    expect(nxnSolvedState(n)).toHaveLength(96);
    expect(isNxnSolved(n, nxnSolvedState(n))).toBe(true);
    const moves = ["U", "R", "F", "D", "L", "B", "Uw", "Rw", "Fw", "2U", "2R", "2F", "3Rw", "x", "y", "z", "r", "u'"];
    for (const move of moves) {
      expect(isNxnSolved(n, applyNxnMoves(n, nxnSolvedState(n), move)), move).toBe(move.startsWith("x") || move.startsWith("y") || move.startsWith("z"));
      expect(applyNxnMoves(n, nxnSolvedState(n), `${move} ${move} ${move} ${move}`), move).toBe(nxnSolvedState(n));
      expect(applyNxnMoves(n, nxnSolvedState(n), `${move} ${invertToken(move)}`), move).toBe(nxnSolvedState(n));
    }
  });

  it("nước rộng và lớp trong chọn đúng các lớp", () => {
    expect(parseNxnMove(n, "R")).toMatchObject({ axis: "x", layers: [3] });
    expect(parseNxnMove(n, "Rw")).toMatchObject({ axis: "x", layers: [3, 2] });
    expect(parseNxnMove(n, "3Rw")).toMatchObject({ axis: "x", layers: [3, 2, 1] });
    expect(parseNxnMove(n, "2R")).toMatchObject({ axis: "x", layers: [2] });
    expect(parseNxnMove(n, "3R")).toMatchObject({ axis: "x", layers: [1] });
    expect(parseNxnMove(n, "L")).toMatchObject({ axis: "x", layers: [0] });
    expect(parseNxnMove(n, "2L")).toMatchObject({ axis: "x", layers: [1] });
    expect(parseNxnMove(n, "Lw")).toMatchObject({ axis: "x", layers: [0, 1] });
    expect(parseNxnMove(n, "4Rw")).toBeNull();
    expect(parseNxnMove(n, "5R")).toBeNull();
  });

  it("scramble 4×4 thật của app đưa khối ra khỏi trạng thái đã giải và giải ngược về lại", () => {
    const scramble = "D2 B L2 F L2 U2 R2 D2 F' U2 R2 U2 D' L F U' F' R F' U2 R Uw2 L F' Rw2 L' B' D2 Fw2 D2 R' F2 U2 L Uw'";
    const scrambled = nxnStateFromScramble(n, scramble);
    expect(isNxnSolved(n, scrambled)).toBe(false);
    const inverse = scramble
      .split(" ")
      .reverse()
      .map(invertToken)
      .join(" ");
    expect(applyNxnMoves(n, scrambled, inverse)).toBe(nxnSolvedState(n));
  });

  // So với cubing.js: bậc của một chuỗi nước đi (số lần lặp để về lại) là bất biến của khối, nên hai mô hình
  // đúng thì phải cho cùng bậc cho mọi chuỗi. Sai lớp, sai trục hay nhầm nước rộng với lớp trong đều làm lệch bậc.
  it("cùng bậc với cubing.js trên các chuỗi nước đi ngẫu nhiên", async () => {
    const kpuzzle = await puzzles["4x4x4"].kpuzzle();
    const random = seeded(2024);
    const pool = [
      ...["U", "R", "F", "D", "L", "B"].flatMap(face => [face, `${face}'`, `${face}2`]),
      ...["Uw", "Rw", "Fw", "Dw", "Lw", "Bw"].flatMap(face => [face, `${face}'`, `${face}2`]),
      ...["2U", "2R", "2F", "2D", "2L", "2B", "3R", "3U", "3Fw", "3Rw", "3Lw"].flatMap(face => [face, `${face}'`]),
      "x", "y'", "z",
    ];

    const ourOrder = (moves: string[]) => {
      const identity = Array.from({ length: 96 }, (_, i) => i);
      const apply = (state: number[]) => {
        let current = state;
        for (const move of moves) {
          const perm = nxnMovePerm(n, move)!;
          const out = new Array<number>(96);
          for (let i = 0; i < 96; i += 1) out[perm[i]!] = current[i]!;
          current = out;
        }
        return current;
      };
      const once = apply(identity);
      let power = once;
      for (let order = 1; order <= 3000; order += 1) {
        if (power.every((value, index) => value === index)) return order;
        power = once.map(value => power[value]!);
      }
      return -1;
    };
    const cubingOrder = (moves: string[]) => {
      const transformation = kpuzzle.algToTransformation(new Alg(moves.join(" ")));
      let power = transformation;
      for (let order = 1; order <= 3000; order += 1) {
        if (power.isIdentityTransformation()) return order;
        power = power.applyTransformation(transformation);
      }
      return -1;
    };

    let compared = 0;
    for (let run = 0; run < 120; run += 1) {
      const length = 2 + Math.floor(random() * 5);
      const moves = Array.from({ length }, () => pool[Math.floor(random() * pool.length)]!);
      const mine = ourOrder(moves);
      const theirs = cubingOrder(moves);
      if (mine === -1 && theirs === -1) continue;
      expect(mine, moves.join(" ")).toBe(theirs);
      compared += 1;
    }
    expect(compared).toBeGreaterThan(90);
  }, 120_000);
});
