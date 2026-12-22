import { describe, expect, it } from "vitest";
import { applyFastMoves, invertAlgorithm, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { LAST_LAYER_ALTERNATIVES } from "./directCaseCatalogData";
import { LAST_LAYER_CASE_ALIASES } from "./caseAliases";
import { listLastLayerDirectCases } from "./directCaseCatalog";
import { ONE_LLL_DIRECT_CASES, ZBLL_DIRECT_CASES } from "./directCaseCatalogData";

describe("directCaseCatalog", () => {
  it("lists every ZBLL case then every 1LLL case for family=all", () => {
    const all = listLastLayerDirectCases({ family: "all", limit: 2000 });
    expect(all).toHaveLength(
      ZBLL_DIRECT_CASES.length + ONE_LLL_DIRECT_CASES.length
    );
    expect(all.slice(0, ZBLL_DIRECT_CASES.length).every(row => row.family === "zbll")).toBe(true);
    expect(all.slice(ZBLL_DIRECT_CASES.length).every(row => row.family === "1lll")).toBe(true);
    expect(new Set(all.map(row => `${row.family}:${row.id}`)).size).toBe(all.length);
  });

  it("filters by family", () => {
    expect(listLastLayerDirectCases({ family: "zbll", limit: 2000 })).toHaveLength(ZBLL_DIRECT_CASES.length);
    expect(listLastLayerDirectCases({ family: "1lll", limit: 2000 })).toHaveLength(ONE_LLL_DIRECT_CASES.length);
  });

  it("derives the case group from the id", () => {
    expect(listLastLayerDirectCases({ family: "zbll", group: "AS", limit: 5 })
      .every(row => row.group === "AS" && row.id.startsWith("ZBLLAS-"))).toBe(true);
    expect(listLastLayerDirectCases({ family: "1lll", group: "01", limit: 10 })
      .every(row => row.group === "01" && row.id.startsWith("1LLL-01-"))).toBe(true);
  });

  it("matches the query case-insensitively against id, group and algorithm", () => {
    const rows = listLastLayerDirectCases({ query: "zbllas-001" });
    expect(rows.map(row => row.id)).toContain("ZBLLAS-001");
  });

  it("clamps the limit to [1, 2000]", () => {
    expect(listLastLayerDirectCases({ limit: 0 })).toHaveLength(1);
    expect(listLastLayerDirectCases({ limit: 10 })).toHaveLength(10);
    expect(listLastLayerDirectCases({ limit: 5000 })).toHaveLength(
      ZBLL_DIRECT_CASES.length + ONE_LLL_DIRECT_CASES.length
    );
  });

  it("returns nothing for an unknown query", () => {
    expect(listLastLayerDirectCases({ query: "NO-SUCH-CASE-XYZ" })).toEqual([]);
  });
});

describe("bộ ZBLL", () => {
  const positionsOf = (algorithm: string) => {
    // khoá của một thế: bốn góc + bốn cạnh tầng cuối, không phụ thuộc AUF
    const forms: string[] = [];
    for (const before of ["", "U", "U2", "U'"])
      for (const after of ["", "U", "U2", "U'"])
        forms.push(applyFastMoves(SOLVED_FAST_STATE, `${before} ${invertAlgorithm(algorithm)} ${after}`.trim()));
    return forms.sort()[0]!;
  };

  it("đủ 472 case, mỗi case một thế riêng", () => {
    expect(ZBLL_DIRECT_CASES).toHaveLength(472);
    expect(new Set(ZBLL_DIRECT_CASES.map(row => positionsOf(row.algorithm))).size).toBe(472);
  });

  it("công thức khác giải đúng hình của case", () => {
    const byId = new Map([...ZBLL_DIRECT_CASES, ...ONE_LLL_DIRECT_CASES].map(row => [row.id, row]));
    for (const [id, list] of Object.entries(LAST_LAYER_ALTERNATIVES))
      for (const algorithm of list)
        expect(applyFastMoves(applyFastMoves(SOLVED_FAST_STATE, invertAlgorithm(byId.get(id)!.algorithm)), algorithm), `${id}: ${algorithm}`).toBe(SOLVED_FAST_STATE);
  });

  it("mã đã gộp trỏ tới case còn lại và vẫn tìm được", () => {
    const ids = new Set([...ZBLL_DIRECT_CASES, ...ONE_LLL_DIRECT_CASES].map(row => row.id));
    for (const [from, to] of Object.entries(LAST_LAYER_CASE_ALIASES)) {
      expect(ids.has(from)).toBe(false);
      expect(ids.has(to)).toBe(true);
    }
    expect(listLastLayerDirectCases({ family: "zbll", query: "ZBLLAS-004" }).map(row => row.id)).toContain("ZBLLAS-003");
    expect(listLastLayerDirectCases({ family: "1lll", query: "1LLL-03-009" }).map(row => row.id)).toContain("1LLL-03-008");
  });
});
