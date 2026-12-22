/** Thời gian ghi theo WCA: cắt còn phần trăm giây (đơn vị trả về là phần trăm giây). */
export const toCentis = (ms: number) => Math.floor((ms + 1e-6) / 10);

/** Trung bình WCA: cộng các lượt đã cắt tới phần trăm giây, làm tròn kết quả tới phần trăm giây, trả về ms. */
export const meanOfCentis = (sum: number, count: number) =>
  Math.round(sum / count) * 10;

export const wcaMean = (values: readonly number[]) =>
  meanOfCentis(
    values.reduce((sum, ms) => sum + toCentis(ms), 0),
    values.length
  );

/** Số lượt bỏ ở mỗi đầu: 5% làm tròn lên, như csTimer (ao5, ao12: 1; ao50: 3; ao100: 5). */
export const trimCount = (size: number) => Math.ceil(size / 20);

/** Trung bình đã bỏ hai đầu; null là DNF, DNF tính là chậm nhất, nhiều DNF hơn số lượt được bỏ thì cả trung bình DNF. */
export function wcaAverage(values: readonly (number | null)[]): number | null {
  const trim = trimCount(values.length);
  const numeric = values
    .filter((value): value is number => value !== null)
    .sort((a, b) => a - b);
  if (values.length < 3 || values.length - numeric.length > trim) return null;
  return wcaMean(numeric.slice(trim, values.length - trim));
}
