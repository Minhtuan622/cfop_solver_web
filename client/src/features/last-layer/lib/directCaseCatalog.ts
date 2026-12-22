/**
 * Pure-TypeScript listing of the verified direct 1LLL/ZBLL cases, shown in the
 * Last Layer Study catalog.
 *
 * Runs in the page (family / group / query / limit), without starting the
 * solver worker. The rows are the solver's own one-look tables
 * (`directCaseCatalogData.ts`, generated from
 * `packages/solver/cfop/src/one_look_data.rs`).
 */
import { ONE_LLL_DIRECT_CASES, LAST_LAYER_ALTERNATIVES, ZBLL_DIRECT_CASES } from "./directCaseCatalogData";
import { LAST_LAYER_CASE_ALIASES } from "./caseAliases";

/** Mã cũ (đã gộp) của từng case, để tìm theo mã cũ vẫn ra. */
const OLD_IDS = new Map<string, string[]>();
for (const [from, to] of Object.entries(LAST_LAYER_CASE_ALIASES)) OLD_IDS.set(to, [...(OLD_IDS.get(to) ?? []), from]);

export type LastLayerCatalogCase = {
  id: string;
  family:
    | "zbll"
    | "1lll"
    | "f2l"
    | "oll"
    | "pll"
    | "cll"
    | "pbl"
    | "edge"
    | "corner"
    | "special"
    | "eg1"
    | "eg2"
    | "coll"
    | "ollcp"
    | "oh-oll"
    | "oh-pll"
    | "ll"
    | "l4e"
    | "sarah-intermediate"
    | "sarah-advanced"
    | "cp"
    | "cs"
    | "csp"
    | "eo"
    | "ep"
    | "obl"
    | "oll-parity"
    | "pll-parity"
    | "l2e"
    | "l3t"
    | "l3t2"
    | "cmll"
    | "lse";
  group: string;
  algorithm: string;
  state: string;
  /** Chữ thêm để tìm ra case: công thức khác và mã cũ đã gộp. */
  searchText?: string;
};

export type ListLastLayerCasesFilter = {
  /** "all" (default), "zbll" or "1lll". */
  family?: "all" | "zbll" | "1lll";
  /** Case group prefix, e.g. "AS" for ZBLLAS-001 or "01" for 1LLL-01-001. */
  group?: string;
  /** Substring match against id, group and algorithm (case-insensitive). */
  query?: string;
  /** Maximum rows to return; clamped to [1, 2000]. */
  limit?: number;
};

function pushCases(
  table: readonly { id: string; algorithm: string; state: string }[],
  tableFamily: "zbll" | "1lll",
  normalizedGroup: string,
  needle: string,
  limit: number,
  rows: LastLayerCatalogCase[]
) {
  for (const row of table) {
    const group =
      tableFamily === "zbll"
        ? row.id.slice(4).split("-", 2)[0]! // "ZBLLAS-001" -> "AS"
        : row.id.split("-")[1]!; // "1LLL-01-001" -> "01"
    if (
      normalizedGroup !== "" &&
      normalizedGroup !== "ALL" &&
      group !== normalizedGroup
    )
      continue;
    const extra = [...(LAST_LAYER_ALTERNATIVES[row.id] ?? []), ...(OLD_IDS.get(row.id) ?? [])].join(" ");
    const searchable = `${row.id} ${group} ${row.algorithm} ${extra}`.toUpperCase();
    if (needle && !searchable.includes(needle)) continue;
    rows.push({
      id: row.id,
      family: tableFamily,
      group,
      algorithm: row.algorithm,
      state: row.state,
      ...(extra ? { searchText: extra } : {}),
    });
    if (rows.length >= limit) return true;
  }
  return false;
}

/** List direct cases in the solver's table order (ZBLL first, then 1LLL). */
export function listLastLayerDirectCases(
  filters: ListLastLayerCasesFilter = {}
): LastLayerCatalogCase[] {
  const normalizedFamily = (filters.family ?? "all").toLowerCase().trim();
  const normalizedGroup = (filters.group ?? "all").toUpperCase().trim();
  const needle = (filters.query ?? "").toUpperCase().trim();
  const limit = Math.max(1, Math.min(filters.limit ?? 120, 2000));
  const rows: LastLayerCatalogCase[] = [];
  if (normalizedFamily === "all" || normalizedFamily === "zbll") {
    if (pushCases(ZBLL_DIRECT_CASES, "zbll", normalizedGroup, needle, limit, rows))
      return rows;
  }
  if (normalizedFamily === "all" || normalizedFamily === "1lll")
    pushCases(ONE_LLL_DIRECT_CASES, "1lll", normalizedGroup, needle, limit, rows);
  return rows;
}
