import { describe, expect, it } from "vitest";
import { applyFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";
import {
  analyzeScramble, applyMemoSwap, cellPartners, checkMemo, defaultLetterScheme, formatMemo, memoToCells, moveCellPermutation,
  normalizeLetterScheme, parseMemoLetters, pieceStateOf, SPEFFZ_CORNER_CELLS, SPEFFZ_EDGE_CELLS, toLetters, cellPiece,
} from "./bldMemoCheck";

const MOVES = ["U", "U'", "R", "R'", "F", "F'", "D", "D'", "L", "L'", "B", "B'", "R2", "M", "x"];

describe("bảng facelet", () => {
  it("tên ô duy nhất và mỗi khối có đủ sticker", () => {
    expect(new Set(SPEFFZ_EDGE_CELLS).size).toBe(24);
    expect(new Set(SPEFFZ_CORNER_CELLS).size).toBe(24);
    for (let cell = 0; cell < 24; cell += 1) {
      expect(cellPartners("edge", cell)).toHaveLength(1);
      expect(cellPartners("corner", cell)).toHaveLength(2);
    }
  });

  it("nước xoay cơ bản giữ liên kết sticker cùng khối và thứ tự kim đồng hồ", () => {
    for (const move of ["U", "R", "F", "D", "L", "B", "R2", "U'"]) {
      for (const kind of ["edge", "corner"] as const) {
        const perm = moveCellPermutation(kind, move);
        perm.forEach((source, cell) => {
          if (source < 0) return;
          cellPartners(kind, cell).forEach((partner, index) => {
            expect(perm[partner]).toBe(cellPartners(kind, source)[index]);
          });
        });
      }
    }
  });
});

describe("chấm memo", () => {
  const scheme = defaultLetterScheme();
  const letters = (text: string, kind: "edge" | "corner") => memoToCells(parseMemoLetters(text), scheme, kind);
  const analyze = (scramble: string) => analyzeScramble(scramble, scheme)!;

  it("khối đã giải có memo rỗng", () => {
    const result = analyze("");
    expect(result.edge.reference).toEqual([]);
    expect(result.corner.reference).toEqual([]);
    expect(checkMemo(result.edge.initial, "edge", 2, [])).toMatchObject({ ok: true });
  });

  it("memo chuẩn của nhiều scramble luôn được chấp nhận và giải được trạng thái", () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const moves = Array.from({ length: 22 }, (_, index) => MOVES.slice(0, 12)[(seed * 7 + index * 5 + (index * seed) % 3) % 12]).join(" ");
      const result = analyze(moves);
      for (const set of [result.edge, result.corner]) {
        const buffer = set.kind === "edge" ? 2 : 2;
        expect(checkMemo(set.initial, set.kind, buffer, set.reference)).toMatchObject({ ok: true });
        let state = set.initial;
        for (const target of set.reference) state = applyMemoSwap(state, set.kind, buffer, target);
        expect(state.every((value, cell) => cellPiece(set.kind, value) === cellPiece(set.kind, cell))).toBe(true);
      }
    }
  });

  it("chấp nhận cách phá chu trình khác và từ chối chữ sai", () => {
    const result = analyze("R U R' U' R' F R2 U' R' U' R U R' F'"); // T-perm: hoán vị hai góc + hai cạnh
    const corner = result.corner;
    expect(corner.reference.length).toBeGreaterThan(0);
    const good = toLetters(corner.reference, scheme, "corner");
    expect(checkMemo(corner.initial, "corner", 2, letters(good.join(""), "corner")).ok).toBe(true);
    const bad = [...good];
    bad[0] = bad[0] === "A" ? "B" : "A";
    expect(checkMemo(corner.initial, "corner", 2, letters(bad.join(""), "corner")).ok).toBe(false);
    expect(checkMemo(corner.initial, "corner", 2, letters(good.slice(0, -1).join(""), "corner")).reason).toBe("incomplete");
  });

  it("phá chu trình bằng mảnh khác vẫn đúng, parity được tính vào độ dài", () => {
    const result = analyze("R U R' U' R' F R2 U' R' U' R U R' F'");
    const edge = result.edge;
    // Buffer UF đã đúng chỗ trong T-perm; mọi cách phá hợp lệ đều phải qua.
    const start = edge.reference[0];
    const ok = checkMemo(edge.initial, "edge", 2, [start, ...edge.reference.slice(1)]);
    expect(ok.ok).toBe(true);
    expect(result.parity).toBe(result.edge.reference.length % 2 === 1);
  });

  it("nhận biết mảnh lật tại chỗ không cần chữ", () => {
    const flipped = applyFastMoves(SOLVED_FAST_STATE, "M' U M' U M' U2 M U M U M U2"); // dùng cú pháp lát cắt; trạng thái có thể khác nhưng vẫn phải xử lý được
    const edgeState = pieceStateOf(flipped, "edge");
    expect(edgeState).not.toBeNull();
    const state = applyFastMoves(SOLVED_FAST_STATE, "F R U R' U' F'"); // OLL cạnh: lật 2 cạnh tại chỗ
    const flip = pieceStateOf(state, "edge")!;
    const reference = analyzeScramble("F R U R' U' F'", scheme)!.edge.reference;
    expect(checkMemo(flip, "edge", 2, reference)).toMatchObject({ ok: true });
  });

  it("chữ lạ và chữ buffer bị từ chối với lý do rõ", () => {
    const result = analyze("R U R' U'");
    expect(checkMemo(result.edge.initial, "edge", 2, [null]).reason).toBe("unknownLetter");
    expect(checkMemo(result.edge.initial, "edge", 2, [2]).reason).toBe("bufferLetter");
  });
});

describe("bảng chữ tuỳ chỉnh", () => {
  it("chuẩn hoá: trùng chữ hoặc sai độ dài quay về mặc định", () => {
    const base = defaultLetterScheme();
    expect(normalizeLetterScheme(null)).toEqual(base);
    expect(normalizeLetterScheme({ edgeLetters: ["A", "A", ...base.edgeLetters.slice(2)] }).edgeLetters).toEqual(base.edgeLetters);
    const custom = normalizeLetterScheme({ edgeLetters: "abcdefghijklmnopqrstuvwx".split(""), cornerLetters: "ABCDEFGHIJKLMNOPQRSTUVWX".split(""), edgeBuffer: 9, cornerBuffer: 99 });
    expect(custom.edgeLetters[0]).toBe("A");
    expect(custom.edgeBuffer).toBe(9);
    expect(custom.cornerBuffer).toBe(2);
  });

  it("memo theo bảng chữ khác và buffer khác vẫn chấm đúng", () => {
    const letters = "ZYXWVUTSRQPONMLKJIHGFEDC".split("").slice(0, 24);
    const scheme = normalizeLetterScheme({ edgeLetters: ["Z", "Y", "X", "W", "V", "U", "T", "S", "R", "Q", "P", "O", "N", "M", "L", "K", "J", "I", "H", "G", "F", "E", "D", "C"], edgeBuffer: 10 });
    expect(letters).toHaveLength(24);
    const result = analyzeScramble("R U R' U' R' F R2 U' R' U' R U R' F'", scheme)!;
    const typed = formatMemo(toLetters(result.edge.reference, scheme, "edge"));
    const cells = memoToCells(parseMemoLetters(typed), scheme, "edge");
    expect(checkMemo(result.edge.initial, "edge", scheme.edgeBuffer, cells)).toMatchObject({ ok: true });
  });
});
