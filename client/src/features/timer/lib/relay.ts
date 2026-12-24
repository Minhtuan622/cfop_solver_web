import { readStoredJson, writeStoredValue } from "@/lib/browserStorage";
import { slidingAverages } from "@/lib/timerRecords";
import type { TimerEventId } from "@/lib/timerEvents";

/**
 * Relay: giải liền nhiều khối trong một lượt bấm giờ. Kết quả lưu ở khoá riêng,
 * không đi vào lịch sử giải từng khối nên không đụng tới PB, trung bình hay chuỗi ngày.
 */
export const RELAY_SETS = [
  { id: "relay-2-4", label: "Relay 2-4", events: ["222", "333", "444"] },
  { id: "relay-2-5", label: "Relay 2-5", events: ["222", "333", "444", "555"] },
  { id: "relay-2-6", label: "Relay 2-6", events: ["222", "333", "444", "555", "666"] },
  { id: "relay-2-7", label: "Relay 2-7", events: ["222", "333", "444", "555", "666", "777"] },
] as const satisfies readonly { id: string; label: string; events: readonly TimerEventId[] }[];

export type RelaySet = (typeof RELAY_SETS)[number];
export type RelayId = RelaySet["id"];
export type RelayPenalty = "none" | "+2" | "DNF";

export type RelayResult = {
  id: string;
  relayId: RelayId;
  elapsedMs: number;
  penalty: RelayPenalty;
  /** Scramble theo đúng thứ tự khối của bộ. */
  scrambles: string[];
  createdAt: number;
};

/** Khối đang chọn ở trang Bấm giờ: rỗng là bấm giờ từng khối như thường. */
export const RELAY_MODE_KEY = "cfop-timer-relay";
export const RELAY_RESULTS_KEY = "cfop-relay-results-v1";
/** Mỗi lượt kèm tới sáu scramble, nên giữ ít hơn lịch sử thường để không đầy bộ nhớ trình duyệt. */
export const RELAY_RESULT_LIMIT = 500;

export function parseRelayId(value: unknown): RelayId | null {
  return RELAY_SETS.find(set => set.id === value)?.id ?? null;
}

export function relaySet(id: RelayId): RelaySet {
  return RELAY_SETS.find(set => set.id === id) ?? RELAY_SETS[0];
}

function isRelayResult(value: unknown): value is RelayResult {
  const item = value as Partial<RelayResult> | null;
  return Boolean(
    item &&
      typeof item.id === "string" &&
      parseRelayId(item.relayId) &&
      Number.isFinite(item.elapsedMs) &&
      (item.penalty === "none" || item.penalty === "+2" || item.penalty === "DNF") &&
      Array.isArray(item.scrambles) &&
      item.scrambles.every(scramble => typeof scramble === "string") &&
      Number.isFinite(item.createdAt),
  );
}

/** Mọi lượt relay của mọi bộ, mới nhất đứng đầu. */
export function readRelayResults(): RelayResult[] {
  const raw = readStoredJson<unknown>(RELAY_RESULTS_KEY, []);
  return Array.isArray(raw) ? raw.filter(isRelayResult) : [];
}

function save(results: RelayResult[]) {
  const next = [...results].sort((left, right) => right.createdAt - left.createdAt).slice(0, RELAY_RESULT_LIMIT);
  return { results: next, saved: writeStoredValue(RELAY_RESULTS_KEY, JSON.stringify(next)) };
}

export function addRelayResult(result: RelayResult) {
  return save([result, ...readRelayResults()]);
}

export function setRelayPenalty(id: string, penalty: RelayPenalty) {
  return save(readRelayResults().map(item => (item.id === id ? { ...item, penalty } : item))).results;
}

export function deleteRelayResult(id: string) {
  return save(readRelayResults().filter(item => item.id !== id)).results;
}

export function restoreRelayResult(result: RelayResult) {
  return save([result, ...readRelayResults().filter(item => item.id !== result.id)]).results;
}

export function relayTime(result: Pick<RelayResult, "elapsedMs" | "penalty">): number | null {
  return result.penalty === "DNF" ? null : result.elapsedMs + (result.penalty === "+2" ? 2000 : 0);
}

/** `results` là các lượt của một bộ, mới nhất đứng đầu. Chưa đủ lượt thì undefined, DNF thì null. */
export function relayStats(results: readonly RelayResult[]) {
  const times = results.map(relayTime);
  const solved = times.filter((time): time is number => time !== null);
  return {
    best: solved.length ? solved.reduce((a, b) => Math.min(a, b)) : times.length ? null : undefined,
    ao5: times.length >= 5 ? slidingAverages(times.slice(0, 5), 5)[0] : undefined,
    count: times.length,
  };
}

/** Lượt mới có nhanh hơn mọi lượt trước của cùng bộ không (lượt đầu tiên chưa tính là phá kỷ lục). */
export function isRelayRecord(previous: readonly RelayResult[], result: RelayResult) {
  const best = relayStats(previous.filter(item => item.relayId === result.relayId)).best;
  const time = relayTime(result);
  return typeof best === "number" && time !== null && time < best;
}

const PENDING_KEY = "cfop-timer-relay-pending";

/** Người tập có thể đã xoay cả bộ khối, nên rời trang rồi quay lại phải thấy đúng các scramble đó. */
export function readPendingRelay(id: RelayId): string[] | null {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(PENDING_KEY) ?? "null") as { relayId?: string; scrambles?: unknown } | null;
    const scrambles = saved?.relayId === id ? saved.scrambles : null;
    return Array.isArray(scrambles) && scrambles.length === relaySet(id).events.length && scrambles.every(item => typeof item === "string" && item)
      ? (scrambles as string[])
      : null;
  } catch {
    return null;
  }
}

export function writePendingRelay(pending: { relayId: RelayId; scrambles: string[] } | null) {
  try {
    if (pending) window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
    else window.sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // Trình duyệt chặn lưu trữ: chỉ mất việc giữ scramble.
  }
}
