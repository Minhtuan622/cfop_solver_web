import { describe, expect, it } from "vitest";
import { decodeShareHash, encodeShareHash } from "./shareLink";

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
