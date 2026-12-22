import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";

/** Số lượt mỗi cửa sổ khi tính tỉ lệ sub-X. */
export const SUBX_WINDOW = 100;

export type SubXWindow = { under: number; total: number };
export type SubXStats = { target: number; recent: SubXWindow; previous: SubXWindow | null; allUnder: number };

/** Mốc mặc định: số giây nguyên ngay dưới trung bình của 100 lượt gần nhất (trung bình 13.67 thì là sub-13). */
export function defaultSubXTarget(entries: readonly SolveHistoryEntry[]): number | null {
  const times: number[] = [];
  for (const entry of entries) {
    const time = effectiveTime(entry);
    if (time !== null) times.push(time);
    if (times.length >= SUBX_WINDOW) break;
  }
  if (!times.length) return null;
  const mean = times.reduce((sum, value) => sum + value, 0) / times.length;
  return Math.max(1, Math.floor(mean / 1000));
}

function windowOf(entries: readonly SolveHistoryEntry[], limitMs: number): SubXWindow {
  let under = 0;
  for (const entry of entries) {
    const time = effectiveTime(entry);
    if (time !== null && time < limitMs) under += 1;
  }
  return { under, total: entries.length };
}

/** entries xếp mới nhất trước. DNF tính vào số lượt nhưng không bao giờ là sub-X. */
export function subXStats(entries: readonly SolveHistoryEntry[], targetSeconds: number): SubXStats {
  const limitMs = targetSeconds * 1000;
  const previous = entries.slice(SUBX_WINDOW, SUBX_WINDOW * 2);
  return {
    target: targetSeconds,
    recent: windowOf(entries.slice(0, SUBX_WINDOW), limitMs),
    previous: previous.length >= SUBX_WINDOW / 2 ? windowOf(previous, limitMs) : null,
    allUnder: windowOf(entries, limitMs).under,
  };
}

export const percent = ({ under, total }: SubXWindow) => (total ? Math.round((under / total) * 100) : 0);
