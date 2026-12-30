import { readStoredJson, writeStoredValue } from "@/lib/browserStorage";
import { slidingAverages } from "@/lib/timerRecords";
import { TIMER_EVENT_IDS, type TimerEventId } from "@shared/timerEvents";

/**
 * Relay: giải liền nhiều khối trong một lượt bấm giờ. Kết quả lưu ở khoá riêng,
 * không đi vào lịch sử giải từng khối nên không đụng tới PB, trung bình hay chuỗi ngày.
 */
/** Khối ghép được vào relay. FMC tính bằng số nước và MBLD vốn đã là nhiều khối nên không có. */
export const RELAY_EVENTS = TIMER_EVENT_IDS.filter(id => id !== "333fm" && id !== "333mbf");

const MINI_GUILDFORD: TimerEventId[] = ["222", "333", "333oh", "444", "555", "pyram", "skewb", "minx", "sq1", "clock"];

/**
 * Bộ dựng sẵn. Guildford gồm mọi nội dung giải tốc độ của WCA, có cả Clock (còn chính thức tới 7/2027)
 * lẫn FTO (chính thức từ 1/2027).
 */
export const RELAY_SETS = [
  { id: "relay-2-4", label: "Relay 2-4", short: "2-4", events: ["222", "333", "444"] },
  { id: "relay-2-5", label: "Relay 2-5", short: "2-5", events: ["222", "333", "444", "555"] },
  { id: "relay-2-6", label: "Relay 2-6", short: "2-6", events: ["222", "333", "444", "555", "666"] },
  { id: "relay-2-7", label: "Relay 2-7", short: "2-7", events: ["222", "333", "444", "555", "666", "777"] },
  { id: "relay-bld", label: "BLD 3-5", short: "BLD 3-5", events: ["333bf", "444bf", "555bf"] },
  { id: "relay-mini-guildford", label: "Mini Guildford", short: "Mini Guildford", events: MINI_GUILDFORD },
  {
    id: "relay-guildford",
    label: "Guildford",
    short: "Guildford",
    events: ["222", "333", "333oh", "444", "555", "666", "777", "pyram", "skewb", "minx", "fto", "sq1", "clock"],
  },
] as const satisfies readonly { id: string; label: string; short: string; events: readonly TimerEventId[] }[];

/** Bộ tự chọn mang luôn danh sách khối trong id, nên mỗi bộ có PB và Ao5 riêng. */
export type RelayId = (typeof RELAY_SETS)[number]["id"] | `relay-custom:${string}`;
export type RelaySet = { id: RelayId; /** Rỗng với bộ tự chọn. */ label: string; events: readonly TimerEventId[] };

/** Gọi ngắn như dân cube, để cả chục khối vẫn gọn trên điện thoại. */
export const RELAY_SHORT_NAMES: Record<TimerEventId, string> = {
  "222": "2×2", "333": "3×3", "333oh": "OH", "333bf": "3BLD", "333fm": "FMC", "333mbf": "MBLD",
  "444": "4×4", "444bf": "4BLD", "555": "5×5", "555bf": "5BLD", "666": "6×6", "777": "7×7",
  pyram: "Pyra", skewb: "Skewb", minx: "Mega", fto: "FTO", sq1: "SQ-1", clock: "Clock",
};

const CUSTOM_PREFIX = "relay-custom:";

/** Id của bộ tự chọn; cần ít nhất hai khối. Thứ tự bấm chọn không tạo ra bộ khác. */
export function customRelayId(events: readonly string[]): RelayId | null {
  const picked = RELAY_EVENTS.filter(id => events.includes(id));
  return picked.length >= 2 ? `${CUSTOM_PREFIX}${picked.join(",")}` : null;
}

export function isCustomRelay(id: RelayId) {
  return id.startsWith(CUSTOM_PREFIX);
}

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
/** Bộ dùng gần nhất, để chọn "Relay" là vào lại đúng bộ đó. */
export const RELAY_LAST_KEY = "cfop-timer-relay-last";
export const RELAY_RESULTS_KEY = "cfop-relay-results-v1";
/** Mỗi lượt kèm cả chục scramble, nên giữ ít hơn lịch sử thường để không đầy bộ nhớ trình duyệt. */
export const RELAY_RESULT_LIMIT = 500;

export function parseRelayId(value: unknown): RelayId | null {
  if (typeof value !== "string") return null;
  if (value.startsWith(CUSTOM_PREFIX)) {
    const id = customRelayId(value.slice(CUSTOM_PREFIX.length).split(","));
    return id === value ? id : null;
  }
  return RELAY_SETS.find(set => set.id === value)?.id ?? null;
}

export function relaySet(id: RelayId): RelaySet {
  const preset = RELAY_SETS.find(set => set.id === id);
  if (preset) return preset;
  const events = id.slice(CUSTOM_PREFIX.length).split(",");
  return { id, label: "", events: RELAY_EVENTS.filter(eventId => events.includes(eventId)) };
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

/** Danh sách mới nhất khi bộ nhớ trình duyệt đầy hoặc bị chặn, để lượt chưa lưu không mất khi giải tiếp. */
let unsaved: RelayResult[] | null = null;

/** Mọi lượt relay của mọi bộ, mới nhất đứng đầu. */
export function readRelayResults(): RelayResult[] {
  if (unsaved) return unsaved;
  const raw = readStoredJson<unknown>(RELAY_RESULTS_KEY, []);
  return Array.isArray(raw) ? raw.filter(isRelayResult) : [];
}

function save(results: RelayResult[]) {
  const next = [...results].sort((left, right) => right.createdAt - left.createdAt).slice(0, RELAY_RESULT_LIMIT);
  const saved = writeStoredValue(RELAY_RESULTS_KEY, JSON.stringify(next));
  unsaved = saved ? null : next;
  return { results: next, saved };
}

/** Ghi lại các lượt đang chỉ nằm trong trang; false là vẫn chưa ghi được. */
export function retryRelaySave() {
  return unsaved ? save(unsaved).saved : true;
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
