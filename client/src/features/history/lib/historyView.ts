import { entrySessionId, type SolveSession } from "@/lib/solveSessions";
import Papa from "papaparse";
import {
  effectiveTime,
  formatSolveResult,
  type SolveHistoryEntry,
} from "@/lib/solveHistory";
import { rollingAverage } from "@/lib/timerRecords";
import { normalizeTimerEventId, type TimerEventId } from "@/lib/timerEvents";

export const CHART_SOLVES = 30;
export const HISTORY_PAGE_SIZE = 50;

export type HistoryFilter = {
  query: string;
  tag: string;
  eventFilter: "all" | TimerEventId;
  /** "all" hoặc id phiên (kể cả "default"). Thiếu nghĩa là mọi phiên. */
  sessionFilter?: string;
  /** Chỉ giữ các lượt trong chừng này ngày gần nhất; thiếu hoặc "all" là mọi lúc. */
  rangeDays?: HistoryRange;
};

export const HISTORY_RANGES = [7, 30, 90, 365] as const;
export type HistoryRange = "all" | (typeof HISTORY_RANGES)[number];

export function average(values: number[]) {
  return values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : 0;
}

export function historyTags(entries: SolveHistoryEntry[]) {
  return Array.from(new Set(entries.flatMap(item => item.tags))).sort((a, b) =>
    a.localeCompare(b)
  );
}

export function filterHistory(
  entries: SolveHistoryEntry[],
  { query, tag, eventFilter, sessionFilter = "all", rangeDays = "all" }: HistoryFilter,
  sessions: readonly SolveSession[] = [],
  now = Date.now()
) {
  const needle = query.trim().toLocaleLowerCase();
  const since = rangeDays === "all" ? Number.NEGATIVE_INFINITY : now - rangeDays * 86_400_000;
  // Điều kiện rẻ trước; chuỗi để tìm chỉ ghép khi có từ khoá, để lịch sử cả chục nghìn lượt lọc vẫn nhanh.
  return entries.filter(item =>
    item.createdAt >= since &&
    (eventFilter === "all" || normalizeTimerEventId(item.eventId) === eventFilter) &&
    (tag === "all" || item.tags.includes(tag)) &&
    (sessionFilter === "all" || entrySessionId(item, sessions) === sessionFilter) &&
    (!needle ||
      `${item.input} ${item.multiBlindScrambles?.join(" ") ?? ""} ${item.note} ${item.tags.join(" ")}`.toLocaleLowerCase().includes(needle))
  );
}

export function validTimes(entries: SolveHistoryEntry[]) {
  return entries.flatMap(item => {
    const time = effectiveTime(item);
    return time === null ? [] : [time];
  });
}

export type HistoryTrendPoint = {
  solve: number;
  seconds: number | null;
  ao5: number | null;
};

export function historyTrend(entries: SolveHistoryEntry[]): HistoryTrendPoint[] {
  const chronological = entries.slice(0, CHART_SOLVES + 4).reverse();
  const toSeconds = (ms: number | null) =>
    ms === null ? null : Number((ms / 1000).toFixed(2));
  return chronological
    .map((item, index) => ({
      seconds: toSeconds(effectiveTime(item)),
      ao5:
        index >= 4
          ? toSeconds(rollingAverage(chronological.slice(index - 4, index + 1)))
          : null,
    }))
    .slice(-CHART_SOLVES)
    .map((point, index) => ({ solve: index + 1, ...point }));
}

export function historyCsv(entries: SolveHistoryEntry[]) {
  const rows: (string | number | null | undefined)[][] = [
    [
      "timestamp",
      "event",
      "base_time_ms",
      "inspection_ms",
      "penalty",
      "result",
      "scramble",
      "mbl_scrambles",
      "solution",
      "note",
      "tags",
    ],
    ...entries.map(item => [
      new Date(item.createdAt).toISOString(),
      normalizeTimerEventId(item.eventId),
      item.elapsedMs,
      item.inspectionMs,
      item.penalty,
      formatSolveResult(item),
      item.input,
      item.multiBlindScrambles?.join("\n") ?? "",
      item.solution,
      item.note,
      item.tags.join("|"),
    ]),
  ];
  return Papa.unparse(rows, { quotes: true, newline: "\n" });
}

export type SolveDayGroup = { key: string; createdAt: number; entries: SolveHistoryEntry[]; best: number | null };

const dayKey = (time: number) => {
  const date = new Date(time);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

/** Gom lượt giải theo ngày (giữ thứ tự đầu vào, mới nhất trước) kèm thời gian tốt nhất của ngày. */
export function groupSolvesByDay(entries: SolveHistoryEntry[]): SolveDayGroup[] {
  const groups: SolveDayGroup[] = [];
  for (const entry of entries) {
    const key = dayKey(entry.createdAt);
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      group = { key, createdAt: entry.createdAt, entries: [], best: null };
      groups.push(group);
    }
    group.entries.push(entry);
    const time = effectiveTime(entry);
    if (time !== null && !entry.multiBlind && (group.best === null || time < group.best)) group.best = time;
  }
  return groups;
}

export function isSameDay(a: number, b: number) {
  return dayKey(a) === dayKey(b);
}
