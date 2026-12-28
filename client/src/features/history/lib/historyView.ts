import { entrySessionId, type SolveSession } from "@/lib/solveSessions";
import Papa from "papaparse";
import {
  effectiveTime,
  formatSolveResult,
  formatSolveTime,
  type SolveHistoryEntry,
} from "@/lib/solveHistory";
import { averagesByEntry, type AveragesAt } from "./averagesAt";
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

/**
 * Từ khoá dạng "<10", "> 20", "<=12.5" là lọc theo thời gian (giây, đã tính phạt; DNF không khớp).
 * Trả về hàm kiểm tra, hoặc null nếu từ khoá không phải dạng này.
 */
export function timeQuery(query: string): ((ms: number | null) => boolean) | null {
  const match = query.trim().replace(",", ".").match(/^(<=|>=|<|>)\s*(\d+(?:\.\d+)?)\s*s?$/i);
  if (!match) return null;
  const limit = Number(match[2]) * 1000;
  const op = match[1];
  return ms => ms !== null && (op === "<" ? ms < limit : op === "<=" ? ms <= limit : op === ">" ? ms > limit : ms >= limit);
}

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

/** Từ khoá đặc biệt: "pb" là các lượt từng phá kỷ lục, "dnf" và "+2" là lượt bị phạt. Không phân biệt hoa thường. */
export function keywordQuery(query: string, isRecord: (id: string) => boolean): ((item: SolveHistoryEntry) => boolean) | null {
  const word = query.trim().toLocaleLowerCase();
  if (word === "pb") return item => isRecord(item.id);
  if (word === "dnf") return item => item.penalty === "DNF";
  if (word === "+2") return item => item.penalty === "+2";
  return null;
}

const searchText = (item: SolveHistoryEntry) =>
  `${item.input} ${item.multiBlindScrambles?.join(" ") ?? ""} ${item.note} ${item.tags.join(" ")}`.toLocaleLowerCase();

/** Tên loại Rubik gõ trong ô tìm, theo cách dân chơi hay gọi. */
const EVENT_ALIASES: Record<string, TimerEventId> = {
  "2x2": "222", "3x3": "333", oh: "333oh", "3x3oh": "333oh", "4x4": "444", "5x5": "555", "6x6": "666", "7x7": "777",
  "3bld": "333bf", "4bld": "444bf", "5bld": "555bf", mbld: "333mbf", fmc: "333fm",
  pyra: "pyram", pyraminx: "pyram", skewb: "skewb", mega: "minx", megaminx: "minx", sq1: "sq1", clock: "clock", fto: "fto",
};

/**
 * Ô tìm gõ được nhiều từ một lúc, ví dụ "oh <15 pb": mỗi từ khoá (pb, dnf, +2, mốc thời gian, tên loại Rubik)
 * là một điều kiện (tên loại Rubik khớp cả khi chữ đó nằm trong ghi chú hay tag), phần còn lại tìm trong scramble, ghi chú và tag. Không có từ khoá nào thì giữ nguyên cả câu để tìm.
 */
export function parseHistoryQuery(query: string, isRecord: (id: string) => boolean = () => false) {
  const tokens = query.trim().replace(/(<=|>=|<|>)\s+/g, "$1").split(/\s+/).filter(Boolean);
  const checks: ((item: SolveHistoryEntry) => boolean)[] = [];
  const words: string[] = [];
  for (const token of tokens) {
    const keyword = keywordQuery(token, isRecord);
    const time = keyword ? null : timeQuery(token);
    const event = keyword || time ? undefined : EVENT_ALIASES[token.toLocaleLowerCase()];
    if (keyword) checks.push(keyword);
    else if (time) checks.push(item => time(effectiveTime(item)));
    // Tên loại Rubik cũng có thể nằm trong ghi chú hay tag (ví dụ tag "OH"), nên khớp một trong hai.
    else if (event) {
      const word = token.toLocaleLowerCase();
      checks.push(item => normalizeTimerEventId(item.eventId) === event || searchText(item).includes(word));
    }
    else words.push(token);
  }
  const needle = (checks.length ? words.join(" ") : query.trim()).toLocaleLowerCase();
  return { checks, needle };
}

export function filterHistory(
  entries: SolveHistoryEntry[],
  { query, tag, eventFilter, sessionFilter = "all", rangeDays = "all" }: HistoryFilter,
  sessions: readonly SolveSession[] = [],
  now = Date.now(),
  isRecord: (id: string) => boolean = () => false
) {
  const { checks, needle } = parseHistoryQuery(query, isRecord);
  const since = rangeDays === "all" ? Number.NEGATIVE_INFINITY : now - rangeDays * 86_400_000;
  // Điều kiện rẻ trước; chuỗi để tìm chỉ ghép khi có từ khoá, để lịch sử cả chục nghìn lượt lọc vẫn nhanh.
  return entries.filter(item =>
    item.createdAt >= since &&
    (eventFilter === "all" || normalizeTimerEventId(item.eventId) === eventFilter) &&
    (tag === "all" || item.tags.includes(tag)) &&
    (sessionFilter === "all" || entrySessionId(item, sessions) === sessionFilter) &&
    checks.every(check => check(item)) &&
    (!needle || searchText(item).includes(needle))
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

/** Show the latest matching solves, but each Ao5 is the actual historical
 * event/session average at that solve (including predecessors hidden by filters).
 */
export function historyTrend(
  entries: SolveHistoryEntry[],
  historicalAverages: ReadonlyMap<string, AveragesAt> = averagesByEntry(entries)
): HistoryTrendPoint[] {
  const toSeconds = (ms: number | null | undefined) =>
    ms == null ? null : Number((ms / 1000).toFixed(2));
  return entries.slice(0, CHART_SOLVES).reverse().map((item, index) => ({
    solve: index + 1,
    seconds: toSeconds(effectiveTime(item)),
    ao5: toSeconds(historicalAverages.get(item.id)?.ao5),
  }));
}

/** Full history: historical Ao5/Ao12 in each stored session do not change with export filters. */
export function historyCsv(entries: SolveHistoryEntry[], history: readonly SolveHistoryEntry[] = entries) {
  const averages = averagesByEntry(history);
  // Trống là chưa đủ lượt.
  const average = (value: number | null | undefined) =>
    value === undefined ? "" : value === null ? "DNF" : formatSolveTime(value);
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
      "ao5",
      "ao12",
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
      average(averages.get(item.id)?.ao5),
      average(averages.get(item.id)?.ao12),
    ]),
  ];
  // Ghi chú, tag bắt đầu bằng = @ hay +/- (không phải số hay "+2") được chèn dấu ' để Excel, Sheets không chạy như công thức.
  return Papa.unparse(rows, { quotes: true, newline: "\n", escapeFormulae: /^[=@\t\r]|^[+-](?![\d.]*$)/ });
}

/** mixed: ngày đó có nhiều loại Rubik, nên "tốt nhất" so 6x6 với 3x3 là vô nghĩa và không hiện. */
export type SolveDayGroup = { key: string; createdAt: number; entries: SolveHistoryEntry[]; best: number | null; mixed: boolean };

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
      group = { key, createdAt: entry.createdAt, entries: [], best: null, mixed: false };
      groups.push(group);
    }
    if (group.entries.length && normalizeTimerEventId(group.entries[0].eventId) !== normalizeTimerEventId(entry.eventId)) group.mixed = true;
    group.entries.push(entry);
    const time = effectiveTime(entry);
    if (time !== null && !entry.multiBlind && !entry.fmc && (group.best === null || time < group.best)) group.best = time;
  }
  return groups;
}

export function isSameDay(a: number, b: number) {
  return dayKey(a) === dayKey(b);
}
