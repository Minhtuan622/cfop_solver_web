/** Một case có khớp chữ đang tìm không. `needle` đã cắt khoảng trắng và viết thường. */
export function matchesCaseQuery(
  item: { id: string; name?: string; group: string; algorithm: string; searchText?: string },
  needle: string,
): boolean {
  return `${item.id} ${item.name ?? ""} ${item.group} ${item.algorithm} ${item.searchText ?? ""}`.toLowerCase().includes(needle);
}
