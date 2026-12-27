import { describe, expect, it } from "vitest";
import { decodeShareHash, encodeShareHash } from "./shareLink";
import { isFlagged, nextFlaggedIndex } from "./flaggedMoves";

const session = {
  scramble: "R U R' U'",
  inspection: "z2",
  startMs: 1200,
  endMs: 9000,
  moves: [
    { move: "U", startMs: 1500, endMs: 1600, confidence: 1 },
    { move: "R'", startMs: 2000, endMs: 2100, confidence: 0.35 },
  ],
};

describe("share link", () => {
  it("mã hoá rồi giải mã ra đúng phiên", () => {
    expect(decodeShareHash(encodeShareHash(session))).toEqual(session);
  });
  it("preserves which moves require review even when confidence is close to the review boundary", () => {
    const original = { ...session, moves: [0.59, 0.595, 0.5999999999999999, 0.6, 0.604, 1, 0, 0.01, 0.99, 0.599].map((confidence, index) => ({
      move: "R", startMs: index * 100, endMs: index * 100 + 50, confidence,
    })) };
    const hash = encodeShareHash(original);
    const raw = JSON.parse(atob(hash.slice(3).replace(/-/g, "+").replace(/_/g, "/")));
    const previous = { ...raw, m: original.moves.map(move => [move.move, move.startMs, move.endMs, Math.round(move.confidence * 100)]) };
    expect(raw.m.every((move: number[]) => Number.isInteger(move[3]))).toBe(true);
    expect(hash.length).toBe(3 + btoa(JSON.stringify(previous)).replace(/=+$/, "").length);
    const decoded = decodeShareHash(hash)!;
    expect(decoded.moves.map(isFlagged)).toEqual(original.moves.map(isFlagged));
    expect(nextFlaggedIndex(decoded.moves, 0)).toBe(1);
    expect(nextFlaggedIndex(decoded.moves, 1)).toBe(2);
    expect(decoded.moves.every((move, i) => Math.abs(move.confidence - original.moves[i].confidence) <= 0.01)).toBe(true);
    expect(decoded.moves.map(({ confidence, ...move }) => move)).toEqual(original.moves.map(({ confidence, ...move }) => move));
  });
  it("keeps the existing integer-percent share representation readable", () => {
    const hash = "#s=" + btoa(JSON.stringify({ v: 1, s: "R", i: "", a: 0, b: 1000, m: [["R'",100,200,59],["x",300,400,60]] }));
    expect(decodeShareHash(hash)?.moves.map(isFlagged)).toEqual([true, false]);
  });
  it("giữ được ký tự có dấu trong scramble", () => {
    const withText = { ...session, scramble: "R U" };
    expect(decodeShareHash(encodeShareHash(withText))?.scramble).toBe("R U");
  });
  it("từ chối hash lạ hoặc hỏng", () => {
    expect(decodeShareHash("#other")).toBeNull();
    expect(decodeShareHash("#s=@@@")).toBeNull();
    expect(decodeShareHash(`#s=${btoa(JSON.stringify({ v: 2, m: [] }))}`)).toBeNull();
  });
});
