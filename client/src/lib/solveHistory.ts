export type SolvePenalty = "none" | "+2" | "DNF";
export type SolveSource = "manual" | "bluetooth" | "smartcube" | "video";
import { z } from "zod";
import { readStoredValue, writeStoredValue } from "./browserStorage";
import { SOLVE_HISTORY_LIMIT, SOLVE_TOMBSTONE_LIMIT } from "@shared/solveHistoryLimits";
import { SOLVE_HISTORY_RESTORED_EVENT } from "./solveHistoryEvents";
import { notifyCfopCloudStateChanged } from "./cloudSyncSignal";
import {
  parseCstimerExport,
  buildCstimerExport,
} from "./cstimer";
import { formatMultiBlindTime, multiBlindResult, type MultiBlindAttempt } from "./multiBlind";
import { normalizeTimerEventId, type TimerEventId } from "./timerEvents";
import { readSolverSettings } from "./appSettings";
import { orientForCross, scrambledState } from "./scrambleOrientation";
import { parseFastMoves } from "./fastCube";
import { translate } from "./i18n";

export const SPLIT_PHASES = ["Cross", "F2L", "OLL", "PLL"] as const;
export type SplitPhase = (typeof SPLIT_PHASES)[number];
export type SolvePhaseSplit = { phase: SplitPhase; markedAtMs: number; elapsedMs: number };
export type SolveHistoryEntry = {
  id: string;
  createdAt: number;
  elapsedMs: number;
  inspectionMs: number;
  input: string;
  inputKind: "scramble" | "state";
  moves: number;
  penalty: SolvePenalty;
  solution: string;
  moveTimes?: number[];
  note: string;
  tags: string[];
  phaseSplits: SolvePhaseSplit[];
  eventId?: TimerEventId;
  source?: SolveSource;
  multiBlind?: MultiBlindAttempt;
  multiBlindScrambles?: string[];
  /** Lượt FMC: `moves` là số nước (OBTM), `elapsedMs` = moves × 1000 như csTimer để thống kê/xếp hạng dùng chung; đây là thời gian dùng thật và ghi chú. */
  fmc?: { timeUsedMs: number; notes: string };
  /** Phiên chứa lượt giải; thiếu nghĩa là phiên "Mặc định" của event. */
  sessionId?: string;
  /** Khối trong Sổ khối đã dùng; lượt cũ không có. */
  cubeId?: string;
  deletedAt?: number;
  /** Lần sửa gần nhất (phạt, ghi chú, tag, phiên): khi gộp hai máy, bản sửa sau thắng. */
  updatedAt?: number;
};

const KEY = "cfop-solve-history-v1";
const MAX_ENTRIES = SOLVE_HISTORY_LIMIT;
export const MAX_SOLVE_TOMBSTONES = SOLVE_TOMBSTONE_LIMIT;
const IMPORT_LIMIT = SOLVE_HISTORY_LIMIT;
/** Khi bộ nhớ trình duyệt đầy, chỉ giữ vết từng nước (để xem lại) ở chừng này lượt mới nhất. */
const MOVE_TRACES_WHEN_FULL = 200;
/** Phát ra khi bộ nhớ trình duyệt đầy và phải bỏ bớt lượt cũ nhất; detail là số lượt đã bỏ. */
export const SOLVE_HISTORY_TRIMMED_EVENT = "cfop-solve-history-trimmed";
type Imported = Partial<SolveHistoryEntry> & Record<string, unknown>;

const finiteNumber = () => z.number().finite();
const nonNegativeNumber = () => z.number().finite().min(0);
const tagsSchema = z
  .array(z.unknown())
  .transform(value => {
    const seen = new Set<string>();
    const tags: string[] = [];
    for (const item of value) {
      if (typeof item !== "string") continue;
      const tag = item.trim();
      if (!tag || seen.has(tag)) continue;
      seen.add(tag);
      tags.push(tag);
      if (tags.length >= 12) break;
    }
    return tags;
  })
  .catch(() => [] as string[]);

const phaseSplitSchema = z.object({
  phase: z.enum(SPLIT_PHASES),
  markedAtMs: nonNegativeNumber(),
  elapsedMs: nonNegativeNumber(),
});
const phaseSplitsSchema = z
  .array(z.unknown())
  .transform(items => {
    const seen = new Set<SplitPhase>();
    const splits: SolvePhaseSplit[] = [];
    for (const raw of items) {
      const parsed = phaseSplitSchema.safeParse(raw);
      if (!parsed.success) continue;
      const { phase, markedAtMs, elapsedMs } = parsed.data;
      if (seen.has(phase)) continue;
      const previous = splits.at(-1)?.markedAtMs ?? 0;
      if (markedAtMs < previous) continue;
      seen.add(phase);
      splits.push({
        phase,
        markedAtMs: Math.round(markedAtMs),
        elapsedMs: Math.round(elapsedMs),
      });
      if (splits.length >= SPLIT_PHASES.length) break;
    }
    return splits;
  })
  .catch(() => [] as SolvePhaseSplit[]);

export const MAX_RECORDED_MOVES = 400;
const moveTimesSchema = z
  .array(z.unknown())
  .transform(items => {
    const times: number[] = [];
    for (const raw of items) {
      if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) return undefined;
      const value = Math.round(raw);
      if (times.length && value < times[times.length - 1]) return undefined;
      times.push(value);
      if (times.length > MAX_RECORDED_MOVES) return undefined;
    }
    return times.length ? times : undefined;
  })
  .optional()
  .catch(undefined);

const multiBlindSchema = z
  .object({
    attempted: finiteNumber().int().min(2),
    solved: finiteNumber().int().min(0),
  })
  .refine(value => value.solved <= value.attempted)
  .transform(value => ({ attempted: value.attempted, solved: value.solved }))
  .optional()
  .catch(() => undefined);

const multiBlindScramblesSchema = z
  .array(z.unknown())
  .transform(items =>
    items
      .filter((item): item is string => typeof item === "string")
      .map(item => item.trim())
      .filter(item => item.length > 0)
      .slice(0, 99),
  )
  .refine(scrambles => scrambles.length > 0)
  .optional()
  .catch(() => undefined);

const fmcSchema = z
  .object({
    timeUsedMs: nonNegativeNumber().transform(value => Math.round(value)).catch(0),
    notes: z.string().transform(value => value.slice(0, 20_000)).catch(""),
  })
  .optional()
  .catch(undefined);

const solveHistoryEntrySchema = z.object({
  id: z.string().min(1).catch(() => crypto.randomUUID()),
  createdAt: finiteNumber().catch(() => Date.now()),
  elapsedMs: nonNegativeNumber().transform(value => Math.round(value)).catch(0),
  inspectionMs: nonNegativeNumber().transform(value => Math.round(value)).catch(0),
  input: z.string().catch(""),
  inputKind: z.enum(["scramble", "state"]).catch("scramble"),
  moves: nonNegativeNumber().transform(value => Math.round(value)).catch(0),
  penalty: z.enum(["none", "+2", "DNF"]).catch("none"),
  solution: z.string().catch(""),
  moveTimes: moveTimesSchema,
  note: z.string().transform(value => value.slice(0, 500)).catch(""),
  tags: tagsSchema,
  phaseSplits: phaseSplitsSchema,
  eventId: z
    .unknown()
    .optional()
    .transform(value => normalizeTimerEventId(value)),
  source: z.enum(["manual", "bluetooth", "smartcube", "video"]).optional().catch(undefined),
  multiBlind: multiBlindSchema,
  multiBlindScrambles: multiBlindScramblesSchema,
  fmc: fmcSchema,
  sessionId: z.string().min(1).max(64).optional().catch(undefined),
  cubeId: z.string().min(1).max(64).optional().catch(undefined),
  deletedAt: finiteNumber().min(0).optional().catch(undefined),
  updatedAt: finiteNumber().min(0).optional().catch(undefined),
});

function fallbackEntry(): SolveHistoryEntry {
  return {
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    elapsedMs: 0,
    inspectionMs: 0,
    input: "",
    inputKind: "scramble",
    moves: 0,
    penalty: "none",
    solution: "",
    note: "",
    tags: [],
    phaseSplits: [],
  };
}

function normalize(item: Imported): SolveHistoryEntry {
  try {
    const parsed = solveHistoryEntrySchema.parse(item);
    if (parsed.moveTimes) {
      const count = parsed.solution.trim().split(/\s+/).filter(Boolean).length;
      if (count !== parsed.moveTimes.length) delete parsed.moveTimes;
    }
    return parsed;
  } catch {
    // Chỉ dựng bản thay thế khi cần: sinh mã cho từng lượt làm đọc vài nghìn lượt chậm hẳn.
    return fallbackEntry();
  }
}
// Smart Cube and video move timestamps and derived phase marks belong
// to the recorded scramble/sequence, not to an edited solution that
// happens to have the same move count and solve the cube. Formatting-only
// changes and independent manual splits must not lose evidence.
const normalizedTraceMoves = (value: string) => parseFastMoves(value).join(" ");
const isRecordedTraceSource = (source: SolveHistoryEntry["source"]) =>
  source === "smartcube" || source === "video";
export function recordedTraceSequenceChanged(
  entry: Pick<SolveHistoryEntry, "source" | "inputKind" | "input" | "solution">,
  patch: Partial<Pick<SolveHistoryEntry, "input" | "solution">>,
) {
  if (!isRecordedTraceSource(entry.source)) return false;
  const solutionChanged = patch.solution !== undefined &&
    normalizedTraceMoves(patch.solution) !== normalizedTraceMoves(entry.solution);
  const normalizeInput = entry.inputKind === "scramble" ? normalizedTraceMoves : (value: string) => value.trim();
  const inputChanged = patch.input !== undefined && normalizeInput(patch.input) !== normalizeInput(entry.input);
  return solutionChanged || inputChanged;
}
function edit(entry: SolveHistoryEntry, patch: Partial<SolveHistoryEntry>) {
  if (isRecordedTraceSource(entry.source)) {
    const changed = recordedTraceSequenceChanged(entry, patch);
    if (patch.solution !== undefined) patch = { ...patch, solution: normalizedTraceMoves(patch.solution) };
    if (changed) patch = { ...patch, moveTimes: undefined, phaseSplits: [] };
  }
  return normalize({ ...entry, ...patch, updatedAt: Date.now() });
}

/** Bản đã đọc gần nhất, để mỗi lần đọc không phải kiểm tra lại cả nghìn lượt khi dữ liệu chưa đổi. */
let cache: { raw: string; entries: SolveHistoryEntry[] } | null = null;

/** Vết xoá chỉ cần để thiết bị khác xoá theo, nên lưu và gửi gọn: cả chục nghìn vết vẫn vừa bộ nhớ. */
export const compactTombstone = (entry: SolveHistoryEntry) =>
  entry.deletedAt
    ? ({ id: entry.id, createdAt: entry.createdAt, deletedAt: entry.deletedAt } as SolveHistoryEntry)
    : entry;

function persist(entries: SolveHistoryEntry[]) {
  const raw = JSON.stringify(entries.map(compactTombstone));
  if (!writeStoredValue(KEY, raw)) return false;
  cache = { raw, entries };
  return true;
}

function withoutOldMoveTimes(entries: SolveHistoryEntry[]) {
  let traces = 0;
  return entries.map((entry) => {
    if (!entry.moveTimes) return entry;
    traces += 1;
    if (traces <= MOVE_TRACES_WHEN_FULL) return entry;
    const { moveTimes: _dropped, ...rest } = entry;
    return rest;
  });
}

/** Không được báo lưu thành công nếu trình duyệt từ chối ghi. */
export class SolveHistoryStorageError extends Error {
  constructor() {
    super("Could not persist solve history");
    this.name = "SolveHistoryStorageError";
  }
}

function write(entries: SolveHistoryEntry[], limit = MAX_ENTRIES, allowTrim = false) {
  let live = entries.filter(entry => !entry.deletedAt).slice(0, limit);
  const tombstones = entries
    .filter(entry => entry.deletedAt)
    .sort((left, right) => (right.deletedAt ?? 0) - (left.deletedAt ?? 0))
    .slice(0, MAX_SOLVE_TOMBSTONES);
  const before = live.length;
  if (!persist([...live, ...tombstones])) {
    // Vết xoá đã lưu phải được giữ nguyên: bỏ đi sẽ làm lượt đã xoá hồi sinh khi gộp với máy khác.
    live = withoutOldMoveTimes(live);
    if (!persist([...live, ...tombstones])) {
      // Chỉ thao tác thêm/nhập được bỏ bớt lượt cũ. Sửa hoặc xoá một lượt không được làm mất lượt khác.
      // Kiểm tra mức tối thiểu trước: nếu không vừa thì bản cũ vẫn còn nguyên, không báo thành công.
      if (!allowTrim || live.length === 0 || !persist([live[0], ...tombstones]))
        throw new SolveHistoryStorageError();
      let fits = 1;
      let tooMany = live.length;
      while (tooMany - fits > 1) {
        const middle = Math.floor((fits + tooMany) / 2);
        if (persist([...live.slice(0, middle), ...tombstones])) fits = middle;
        else tooMany = middle;
      }
      live = live.slice(0, fits);
    }
  }
  if (live.length < before && typeof window !== "undefined")
    window.dispatchEvent(new CustomEvent(SOLVE_HISTORY_TRIMMED_EVENT, { detail: before - live.length }));
  notifyCfopCloudStateChanged();
  return live;
}

export function readStoredSolveHistory(): SolveHistoryEntry[] {
  const raw = readStoredValue(KEY);
  if (raw === null) return [];
  if (cache?.raw === raw) return cache.entries.slice();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const entries = parsed
    .filter((item): item is Imported =>
      Boolean(item) && typeof item === "object" && !Array.isArray(item),
    )
    .map(normalize);
  cache = { raw, entries };
  return entries.slice();
}

export function readSolveHistory(): SolveHistoryEntry[] {
  return readStoredSolveHistory().filter((entry) => !entry.deletedAt);
}
const liveEntries = (entries: SolveHistoryEntry[]) =>
  entries.filter((entry) => !entry.deletedAt);
export function addSolveHistory(entry: Omit<SolveHistoryEntry, "id" | "createdAt" | "penalty" | "solution" | "note" | "tags" | "phaseSplits" | "moveTimes"> & Partial<Pick<SolveHistoryEntry, "penalty" | "solution" | "moveTimes" | "note" | "tags" | "phaseSplits">>): SolveHistoryEntry {
  const item = normalize({ ...entry, id: crypto.randomUUID(), createdAt: Date.now() }); return write([item, ...readStoredSolveHistory()], MAX_ENTRIES, true)[0]!;
}
export function updateSolveHistory(id: string, patch: Partial<Pick<SolveHistoryEntry, "elapsedMs" | "inspectionMs" | "input" | "moves" | "penalty" | "solution" | "moveTimes" | "note" | "tags" | "phaseSplits" | "multiBlind" | "multiBlindScrambles" | "sessionId" | "cubeId">>): SolveHistoryEntry[] { const next = readStoredSolveHistory().map((entry) => entry.id === id && !entry.deletedAt ? edit(entry, patch) : entry); return write(next); }
/** Chuyển mọi lượt giải của một phiên sang phiên khác (`undefined` = phiên Mặc định). Không xoá lượt nào. */
export function reassignSolveSession(fromSessionId: string, toSessionId: string | undefined): SolveHistoryEntry[] {
  const next = readStoredSolveHistory().map((entry) =>
    entry.sessionId === fromSessionId ? edit(entry, { sessionId: toSessionId }) : entry,
  );
  return write(next);
}
/** Tối đa số tag một lượt giải giữ được (khớp tagsSchema). */
const MAX_TAGS = 12;

/**
 * Gắn một tag cho nhiều lượt cùng lúc, ghi bộ nhớ một lần. Lượt đã có tag đó hoặc đủ 12 tag thì giữ nguyên.
 * updated là số lượt thật sự được thêm tag, để thông báo không đếm cả lượt bị bỏ qua.
 */
export function tagSolveHistoryMany(ids: Iterable<string>, tag: string): { entries: SolveHistoryEntry[]; updated: number } {
  const clean = tag.trim();
  const selected = new Set(ids);
  let updated = 0;
  const next = readStoredSolveHistory().map((entry) => {
    if (!clean || !selected.has(entry.id) || entry.deletedAt || entry.tags.includes(clean) || entry.tags.length >= MAX_TAGS) return entry;
    updated += 1;
    return edit(entry, { tags: [...entry.tags, clean] });
  });
  return { entries: updated ? write(next) : liveEntries(next), updated };
}
/** Đặt cùng một phạt cho nhiều lượt (mỗi lượt có thể một phạt khi hoàn tác), ghi bộ nhớ một lần. */
export function setSolvePenalties(penalties: ReadonlyMap<string, SolvePenalty>): SolveHistoryEntry[] {
  const next = readStoredSolveHistory().map((entry) => {
    const penalty = penalties.get(entry.id);
    return penalty && !entry.deletedAt && entry.penalty !== penalty ? edit(entry, { penalty }) : entry;
  });
  return write(next);
}
/** Chuyển nhiều lượt sang phiên khác trong một lần ghi (`undefined` = phiên Mặc định). */
export function setSolveSessions(sessionIds: ReadonlyMap<string, string | undefined>): SolveHistoryEntry[] {
  const next = readStoredSolveHistory().map((entry) =>
    sessionIds.has(entry.id) && !entry.deletedAt && entry.sessionId !== sessionIds.get(entry.id) ? edit(entry, { sessionId: sessionIds.get(entry.id) }) : entry,
  );
  return write(next);
}
export function deleteSolveHistory(id: string): SolveHistoryEntry[] {
  return deleteSolveHistoryMany([id]);
}
export function deleteSolveHistoryMany(ids: Iterable<string>): SolveHistoryEntry[] {
  const selected = new Set(ids);
  const next = readStoredSolveHistory().map((entry) =>
    selected.has(entry.id) && !entry.deletedAt ? normalize({ ...entry, deletedAt: Date.now() }) : entry,
  );
  return write(next);
}
/**
 * Hoàn tác xoá: thêm lại các lượt vừa xoá với id mới, giữ nguyên giờ giải. Dùng id mới vì vết xoá cũ có thể đã lên mây,
 * và khi gộp với mây vết xoá luôn thắng bản còn sống cùng id.
 */
export function restoreSolveHistory(removed: readonly SolveHistoryEntry[]): SolveHistoryEntry[] {
  const copies = removed.map(({ deletedAt: _deletedAt, ...entry }) => normalize({ ...entry, id: crypto.randomUUID() }));
  const next = [...copies, ...readStoredSolveHistory()].sort((left, right) => right.createdAt - left.createdAt);
  const saved = write(next);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SOLVE_HISTORY_RESTORED_EVENT));
  return saved;
}
export function importSolveHistory(payload: unknown): SolveHistoryEntry[] {
  const raw = Array.isArray(payload) ? payload : payload && typeof payload === "object" && Array.isArray((payload as { entries?: unknown }).entries) ? (payload as { entries: unknown[] }).entries : null;
  if (!raw) throw new Error("Invalid backup");
  const seen = new Set<string>();
  const entries = raw.filter((item): item is Imported => Boolean(item) && typeof item === "object" && !Array.isArray(item)).map(normalize).filter((item) => { if (seen.has(item.id)) return false; seen.add(item.id); return true; }).sort((a, b) => b.createdAt - a.createdAt);
  return write(entries, MAX_ENTRIES, true);
}

export type CstimerImportSummary = {
  sessions: number;
  imported: number;
  duplicates: number;
  skippedSessions: number;
  invalidSolves: number;
  truncated: number;
};

function cstimerEntryKey(entry: {
  createdAt: number;
  elapsedMs: number;
  penalty: SolvePenalty;
  input: string;
  eventId?: string | undefined;
}) {
  return `${entry.createdAt}|${entry.elapsedMs}|${entry.penalty}|${entry.input}|${normalizeTimerEventId(entry.eventId)}`;
}

export function importCstimerSolveHistory(
  payload: unknown,
): CstimerImportSummary {
  const parsed = parseCstimerExport(payload);
  const stored = readStoredSolveHistory();
  const existing = liveEntries(stored);
  const tombstones = stored.filter((entry) => entry.deletedAt);
  const seen = new Set(existing.map(cstimerEntryKey));

  const merged: SolveHistoryEntry[] = [];
  let duplicates = 0;
  for (const raw of parsed.entries) {
    const entry: SolveHistoryEntry = normalize({
      ...raw,
      id: crypto.randomUUID(),
      inputKind: "scramble" as const,
      moves: 0,
      solution: "",
      inspectionMs: 0,
      tags: ["csTimer"],
      phaseSplits: [],
      source: "manual",
    });
    const key = cstimerEntryKey(entry);
    if (seen.has(key)) {
      duplicates += 1;
      continue;
    }
    seen.add(key);
    merged.push(entry);
  }

  const all = [...merged, ...existing].sort(
    (a, b) => b.createdAt - a.createdAt,
  );
  const saved = write([...all.slice(0, IMPORT_LIMIT), ...tombstones], IMPORT_LIMIT, true);
  const truncated = all.length - saved.length;
  const importedIds = new Set(merged.map(entry => entry.id));
  return {
    sessions: parsed.sessions,
    imported: saved.filter(entry => importedIds.has(entry.id)).length,
    duplicates,
    skippedSessions: parsed.skippedSessions,
    invalidSolves: parsed.invalidSolves,
    truncated,
  };
}

export function exportCstimerSolveHistory(): Record<string, unknown> {
  return buildCstimerExport(readSolveHistory());
}
export function exportSolveHistory() { return { schema: "cfop-solver-timer-history", version: 2, exportedAt: new Date().toISOString(), entries: readSolveHistory() }; }
export function effectiveTime(entry: SolveHistoryEntry): number | null { return entry.penalty === "DNF" ? null : entry.elapsedMs + (entry.penalty === "+2" ? 2000 : 0); }
export function formatSolveTime(ms: number) {
  const centis = Math.floor(Math.floor(ms + 1e-6) / 10);
  const minutes = Math.floor(centis / 6000);
  const seconds = Math.floor(centis / 100) % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}.${(centis % 100).toString().padStart(2, "0")}`;
}
export function formatTimerReadout(ms: number) { return formatSolveTime(Math.max(0, ms)); }
/**
 * Lượt FMC theo kiểu mới (lưu số nước, có trường `fmc`). Trước khi có chế độ FMC, 333fm là môn bấm giờ thường
 * và lưu thời gian thật, nên chỉ dựa vào eventId sẽ biến các lượt cũ thành "0 nước" và trộn ms với số nước.
 */
export const isFmcEntry = (entry: Pick<SolveHistoryEntry, "eventId" | "fmc">) => entry.eventId === "333fm" && Boolean(entry.fmc);
/** Số nước FMC kèm đơn vị theo ngôn ngữ đang chọn. */
export function fmcMoveLabel(moves: number) {
  const language = typeof localStorage !== "undefined" && localStorage.getItem("cfop-language") === "en" ? "en" : "vi";
  return translate(language, "timer.fmc.moveCount", { count: moves });
}
/** Giá trị thống kê của FMC (số nước × 1000, xem `saveFmc`) thành số nước; trung bình giữ hai chữ số lẻ như WCA. */
export function fmcValueLabel(value: number) {
  return fmcMoveLabel(Math.round(value / 10) / 100);
}
export function formatSolveResult(entry: SolveHistoryEntry) {
  const time = effectiveTime(entry);
  if (isFmcEntry(entry)) return time === null ? "DNF" : fmcMoveLabel(entry.moves);
  if (entry.multiBlind) {
    const result = multiBlindResult(entry.multiBlind, entry.elapsedMs);
    const summary = `${result.solved}/${result.attempted} · ${result.score}đ · ${formatMultiBlindTime(entry.elapsedMs)}`;
    return time === null || !result.valid ? `DNF · ${summary}` : summary;
  }
  return time === null ? "DNF" : `${formatSolveTime(time)}${entry.penalty === "+2" ? "+" : ""}`;
}

export function initialStateFor(entry: SolveHistoryEntry) {
  return entry.inputKind === "state" && entry.input.length === 54
    ? entry.input
    : orientForCross(scrambledState(entry.input), readSolverSettings().crossColor);
}
