import { describe, expect, it } from "vitest";
import { buildPlayKeyGroups } from "./PlayKeyMap";

const keysFor = (rows: { move: string; keys: string[] }[], move: string) =>
  rows.find(row => row.move === move)?.keys ?? [];

describe("buildPlayKeyGroups", () => {
  const groups = buildPlayKeyGroups();

  it("khớp bộ phím mặt của csTimer", () => {
    expect(keysFor(groups.faces, "R")).toEqual(["i"]);
    expect(keysFor(groups.faces, "R'")).toEqual(["k"]);
    expect(keysFor(groups.faces, "U")).toEqual(["j"]);
    expect(keysFor(groups.faces, "U'")).toEqual(["f"]);
    expect(groups.faces).toHaveLength(12);
  });

  it("tách nhóm rộng, slice và xoay cả khối", () => {
    expect(groups.wide.every(row => /^[a-z]/.test(row.move))).toBe(true);
    expect(groups.slice.every(row => /^[MES]/.test(row.move))).toBe(true);
    expect(groups.rotate.map(row => row.move).sort()).toEqual(
      ["x", "x'", "y", "y'", "z", "z'"].sort()
    );
  });

  it("mỗi phím chỉ xuất hiện một lần", () => {
    const all = Object.values(groups).flatMap(rows => rows.flatMap(row => row.keys));
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("buildPlayKeyGroups cho 2×2", () => {
  const groups = buildPlayKeyGroups("222");

  it("chỉ còn phím xoay mặt và xoay cả khối", () => {
    expect(groups.faces).toHaveLength(12);
    expect(groups.wide).toEqual([]);
    expect(groups.slice).toEqual([]);
    expect(groups.rotate.map(row => row.move).sort()).toEqual(["x", "x'", "y", "y'", "z", "z'"].sort());
  });
});

describe("buildPlayKeyGroups cho 4×4", () => {
  const groups = buildPlayKeyGroups("444");

  it("slice là lớp trong 2L, 2D, 2F; không còn M, E, S", () => {
    expect(groups.slice.map(row => row.move).sort()).toEqual(["2D", "2D'", "2F", "2F'", "2L", "2L'"].sort());
    expect(keysFor(groups.slice, "2L")).toEqual(["5", "6"]);
    expect(groups.faces).toHaveLength(12);
    expect(groups.wide.length).toBeGreaterThan(0);
  });
});
