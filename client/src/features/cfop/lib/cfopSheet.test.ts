import { describe, expect, it } from "vitest";
import { CFOP_CATALOG, CFOP_COUNTS } from "./cfopCatalog";
import { buildSheetEntries, paginateSheet, SHEET_PER_PAGE } from "./cfopSheet";

const base = { cases: CFOP_CATALOG, custom: {}, practicedKeys: new Set<string>(), masteredKeys: new Set<string>() };

describe("buildSheetEntries", () => {
  it("lấy đủ case của một bộ", () => {
    expect(buildSheetEntries({ ...base, family: "oll", scope: "all" })).toHaveLength(CFOP_COUNTS.oll);
    expect(buildSheetEntries({ ...base, family: "pll", scope: "all" })).toHaveLength(CFOP_COUNTS.pll);
  });

  it("OLL 57 case vừa trong 3 trang A4", () => {
    const rows = buildSheetEntries({ ...base, family: "oll", scope: "all" });
    expect(rows).toHaveLength(57);
    expect(paginateSheet(rows).length).toBeLessThanOrEqual(3);
    expect(SHEET_PER_PAGE * 3).toBeGreaterThanOrEqual(57);
  });

  it("chỉ case đang học: đã luyện nhưng chưa thuộc", () => {
    const rows = buildSheetEntries({
      ...base,
      family: "oll",
      scope: "learning",
      practicedKeys: new Set(["oll:OLL-01", "oll:OLL-02", "oll:OLL-03"]),
      masteredKeys: new Set(["oll:OLL-02"]),
    });
    expect(rows.map(row => row.id)).toEqual(["OLL-01", "OLL-03"]);
  });

  it("in công thức riêng nếu có và đánh dấu", () => {
    const rows = buildSheetEntries({ ...base, family: "oll", scope: "all", custom: { "OLL-27": { algorithm: "R U R' U R U2 R' U", updatedAt: 1 }, "OLL-28": { algorithm: "", updatedAt: 2 } } });
    const mine = rows.find(row => row.id === "OLL-27")!;
    expect(mine.algorithm).toBe("R U R' U R U2 R' U");
    expect(mine.custom).toBe(true);
    const reset = rows.find(row => row.id === "OLL-28")!;
    expect(reset.custom).toBe(false);
    expect(reset.algorithm).toBe(CFOP_CATALOG.find(item => item.id === "OLL-28")!.algorithm);
  });
});

describe("paginateSheet", () => {
  it("chia trang theo số ô mỗi trang", () => {
    const pages = paginateSheet(Array.from({ length: 50 }, (_, index) => index));
    expect(pages.map(page => page.length)).toEqual([24, 24, 2]);
    expect(paginateSheet([])).toEqual([]);
  });

  it("vẫn đánh dấu công thức riêng khi danh mục truyền vào đã gộp sẵn công thức đó", () => {
    const custom = { "OLL-27": { algorithm: "R U R' U R U2 R' U", updatedAt: 1 } };
    // Trang Học truyền danh mục đã thay công thức riêng vào, như CfopStudyLab.
    const merged = CFOP_CATALOG.map(item => (custom[item.id as keyof typeof custom] ? { ...item, algorithm: custom[item.id as keyof typeof custom].algorithm } : item));
    const rows = buildSheetEntries({ ...base, cases: merged, family: "oll", scope: "all", custom });
    expect(rows.find(row => row.id === "OLL-27")!.custom).toBe(true);
    expect(rows.find(row => row.id === "OLL-28")!.custom).toBe(false);
  });
});
