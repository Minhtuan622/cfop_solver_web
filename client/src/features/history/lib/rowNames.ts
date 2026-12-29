/**
 * Tên đọc được cho từng hàng lượt giải. Hai hàng trùng tên thì thêm ngày, vẫn trùng thì thêm số thứ tự,
 * để trình đọc màn hình và điều khiển bằng giọng nói chọn đúng lượt.
 */
export function solveRowNames<T extends { id: string }>(
  entries: readonly T[],
  nameOf: (entry: T) => string,
  dayOf: (entry: T) => string,
): Map<string, string> {
  const count = (values: string[]) => values.reduce((map, value) => map.set(value, (map.get(value) ?? 0) + 1), new Map<string, number>());
  const base = entries.map(nameOf);
  const baseCount = count(base);
  const dated = entries.map((entry, index) => (baseCount.get(base[index])! > 1 ? `${base[index]}, ${dayOf(entry)}` : base[index]));
  const datedCount = count(dated);
  const seen = new Map<string, number>();
  return new Map(entries.map((entry, index) => {
    const name = dated[index];
    if (datedCount.get(name)! < 2) return [entry.id, name];
    const order = (seen.get(name) ?? 0) + 1;
    seen.set(name, order);
    return [entry.id, `${name} (${order})`];
  }));
}
