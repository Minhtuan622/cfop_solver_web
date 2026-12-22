import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { slidingAverages } from "@/lib/timerRecords";

/**
 * Lượt kế phải thế nào để phá kỷ lục ao5: dưới một mốc, hay lượt nào cũng không phá được.
 * Không có trường hợp lượt nào cũng phá: ao5 gồm 4 lượt gần nhất và một DNF không thể nhanh hơn ao5 của chính 4 lượt đó với lượt trước chúng.
 */
export type Ao5Target = { kind: "under"; ms: number } | { kind: "none" };


/** Trung bình kiểu WCA trên các giá trị đã tính phạt: bỏ một lượt nhanh nhất và một lượt chậm nhất, DNF tính là chậm nhất, hai DNF thì là DNF. */
function average(values: readonly (number | null)[]) {
  const numeric = values.filter((value): value is number => value !== null).sort((a, b) => a - b);
  const dnf = values.length - numeric.length;
  if (dnf >= 2) return null;
  const core = dnf === 1 ? numeric.slice(1) : numeric.slice(1, -1);
  return core.reduce((sum, value) => sum + value, 0) / core.length;
}

/**
 * entries xếp mới nhất trước (như danh sách ở màn bấm giờ). size là 5 cho ao5, 12 cho ao12; cần ít nhất size lượt để đã có kỷ lục.
 * Mốc trả về là thời gian đã làm tròn xuống tới phần trăm giây, nên giải dưới mốc đó chắc chắn phá kỷ lục.
 */
export function ao5Target(entries: readonly SolveHistoryEntry[], size = 5): Ao5Target | null {
  if (entries.length < size) return null;
  const values = entries.map(effectiveTime);
  let best = Number.POSITIVE_INFINITY;
  for (const mean of slidingAverages(values, size)) {
    if (mean !== null && mean < best) best = mean;
  }
  if (!Number.isFinite(best)) return null;
  const recent = values.slice(0, size - 1);
  const withNext = (next: number | null) => average([next, ...recent]);
  const fastest = withNext(0);
  if (fastest === null || fastest >= best) return { kind: "none" };
  // Tìm thời gian nhỏ nhất mà ao5 không còn nhanh hơn kỷ lục; giải dưới mốc đó là phá.
  let low = 0;
  let high = 1;
  while ((withNext(high) ?? Number.POSITIVE_INFINITY) < best && high < 864_000_000) high *= 2;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if ((withNext(middle) ?? Number.POSITIVE_INFINITY) < best) low = middle;
    else high = middle;
  }
  const ms = Math.floor(high / 10) * 10;
  return ms > 0 ? { kind: "under", ms } : { kind: "none" };
}

/** Ao5 hay ao12 sau lượt kế nằm trong khoảng nào: lượt kế nhanh nhất có thể, và lượt kế DNF. */
export function nextAverageRange(entries: readonly SolveHistoryEntry[], size: number) {
  if (entries.length < size - 1) return null;
  const recent = entries.slice(0, size - 1).map(effectiveTime);
  return { best: average([0, ...recent]), worst: average([null, ...recent]) };
}
