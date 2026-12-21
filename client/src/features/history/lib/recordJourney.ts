import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { normalizeTimerEventId } from "@/lib/timerEvents";

export type RecordStep = { time: number; value: number; gain: number | null };
export type RecordJourney = { single: RecordStep[]; ao5: RecordStep[] };

/** ao5 kiểu WCA: bỏ lượt nhanh nhất và chậm nhất; hai DNF trở lên thì cả ao5 là DNF. */
function ao5(values: readonly (number | null)[]) {
  const dnf = values.filter(value => value === null).length;
  if (dnf > 1) return null;
  const sorted = values.map(value => value ?? Number.POSITIVE_INFINITY).sort((a, b) => a - b);
  const middle = sorted.slice(1, 4);
  return middle.reduce((sum, value) => sum + value, 0) / 3;
}

function push(steps: RecordStep[], time: number, value: number) {
  const before = steps.at(-1)?.value;
  if (before !== undefined && value >= before) return;
  steps.push({ time, value, gain: before === undefined ? null : before - value });
}

/** Các lần phá kỷ lục single và ao5 theo thời gian. Chỉ tính khi các lượt cùng một loại Rubik (không phải FMC hay nhiều khối bịt mắt). */
export function recordJourney(entries: readonly SolveHistoryEntry[]): RecordJourney | null {
  const usable = entries.filter(entry => !entry.multiBlind && !entry.fmc);
  if (!usable.length) return null;
  const events = new Set(usable.map(entry => normalizeTimerEventId(entry.eventId)));
  if (events.size !== 1) return null;
  const ordered = [...usable].sort((a, b) => a.createdAt - b.createdAt);
  const single: RecordStep[] = [];
  const average: RecordStep[] = [];
  const window: (number | null)[] = [];
  for (const entry of ordered) {
    const value = effectiveTime(entry);
    if (value !== null) push(single, entry.createdAt, value);
    window.push(value);
    if (window.length > 5) window.shift();
    if (window.length === 5) {
      const mean = ao5(window);
      if (mean !== null) push(average, entry.createdAt, Math.round(mean));
    }
  }
  return { single, ao5: average };
}
