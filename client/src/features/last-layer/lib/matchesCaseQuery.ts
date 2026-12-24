type SearchableCase = { id: string; name?: string; group: string; algorithm: string; searchText?: string };

// "F2L 3" và "F2L 03" là một: bỏ số 0 đứng đầu ở cả chữ gõ lẫn tên case.
const normalize = (text: string) => text.toLowerCase().replace(/\b0+(?=\d)/g, "");

/** Một case có khớp chữ đang tìm không. `needle` đã cắt khoảng trắng và viết thường. */
export function matchesCaseQuery(item: SearchableCase, needle: string): boolean {
  return normalize(`${item.id} ${item.name ?? ""} ${item.group} ${item.algorithm} ${item.searchText ?? ""}`).includes(normalize(needle));
}

/** Số càng nhỏ càng đứng trước: đúng tên, đúng biệt danh trong ngoặc, đầu tên, trong tên, rồi mới tới công thức. */
export function caseQueryRank(item: SearchableCase, needle: string): number {
  const name = normalize(item.name ?? item.id);
  const query = normalize(needle);
  if (name === query) return 0;
  if (name.includes(`(${query})`)) return 1;
  if (name.startsWith(query) && !/^\d/.test(name.slice(query.length))) return 2;
  return name.includes(query) ? 3 : 4;
}
