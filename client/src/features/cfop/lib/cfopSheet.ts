import { effectiveAlgorithm, type CfopCustomAlgorithms } from "./cfopCustomAlgorithms";
import type { CfopCatalogCase } from "./cfopCatalog";
import { CFOP_CASES, type CfopFamily } from "./cfopCatalogData";

/** Công thức mặc định theo id case. Danh mục truyền vào đã gộp công thức riêng, nên phải so với bảng gốc. */
const DEFAULT_ALGORITHMS = new Map(CFOP_CASES.map(row => [row.id, row.algorithm]));

export const SHEET_FAMILIES: readonly { value: CfopFamily; label: string }[] = [
  { value: "oll", label: "OLL" },
  { value: "pll", label: "PLL" },
  { value: "f2l", label: "F2L" },
  { value: "coll", label: "COLL" },
  { value: "ollcp", label: "OLLCP" },
  { value: "oh-oll", label: "OH · OLL" },
  { value: "oh-pll", label: "OH · PLL" },
];

export type SheetScope = "all" | "learning";

export type SheetEntry = {
  id: string;
  name: string;
  group: string;
  family: CfopFamily;
  algorithm: string;
  state: string;
  /** Đang dùng công thức riêng của người dùng. */
  custom: boolean;
};

export const SHEET_COLUMNS = 4;
export const SHEET_ROWS_PER_PAGE = 6;
export const SHEET_PER_PAGE = SHEET_COLUMNS * SHEET_ROWS_PER_PAGE;

/**
 * Các case cần in: chọn theo bộ, và theo phạm vi (tất cả hoặc chỉ case đang học: đã luyện nhưng chưa thuộc).
 * Công thức in là công thức người dùng đã chọn, không phải bản mặc định.
 */
export function buildSheetEntries(input: {
  cases: readonly CfopCatalogCase[];
  family: CfopFamily;
  scope: SheetScope;
  custom: CfopCustomAlgorithms;
  /** Khoá `family:id` của các case đã có lịch sử luyện. */
  practicedKeys: ReadonlySet<string>;
  masteredKeys: ReadonlySet<string>;
}): SheetEntry[] {
  const rows: SheetEntry[] = [];
  for (const item of input.cases) {
    if (item.family !== input.family) continue;
    const key = `${item.family}:${item.id}`;
    if (input.scope === "learning" && (!input.practicedKeys.has(key) || input.masteredKeys.has(key))) continue;
    const algorithm = effectiveAlgorithm(input.custom, item.id, item.algorithm);
    rows.push({
      id: item.id,
      name: item.name,
      group: item.group,
      family: item.family as CfopFamily,
      algorithm,
      state: item.state,
      custom: algorithm !== (DEFAULT_ALGORITHMS.get(item.id) ?? item.algorithm),
    });
  }
  return rows;
}

export function paginateSheet<T>(entries: readonly T[], perPage = SHEET_PER_PAGE): T[][] {
  const pages: T[][] = [];
  for (let start = 0; start < entries.length; start += perPage) pages.push(entries.slice(start, start + perPage));
  return pages;
}
