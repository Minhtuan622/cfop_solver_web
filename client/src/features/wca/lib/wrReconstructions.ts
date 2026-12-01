import { buildReplayPath } from "@/lib/replayLink";
import { buildTimerPath } from "@/lib/timerLink";
import { isTimerEventId } from "@/lib/timerEvents";
import { WR_RECONSTRUCTIONS } from "./wrReconstructions.data";

export type WrKind = "single" | "average";

export type WrSource = {
  name: "reco.nz";
  url: string;
  /** Người dựng lại lời giải từ video. */
  by: string | null;
  /** Id video YouTube của lượt giải (nếu reco.nz có). */
  videoId?: string;
};

export type WrAttempt = {
  /** Số thứ tự lượt trong vòng (1..5). */
  n: number;
  /** Centisecond (hoặc số nước với FMC); số âm là DNF. */
  timeCs: number;
  scramble?: string;
  /** `wca`: trùng scramble chính thức của WCA. `reco`: lấy từ reco.nz, lời giải đã được kiểm là giải đúng scramble này. */
  scrambleSource?: "wca" | "reco";
  /** Lời giải, mỗi dòng một bước, có thể kèm chú thích sau `//`. */
  solution?: string;
  source?: WrSource;
};

export type WrEntry = {
  eventId: string;
  kind: WrKind;
  /** Giá trị kỷ lục như WCA công bố; dùng để chỉ hiện khi vẫn còn là kỷ lục hiện tại. */
  valueCs: number;
  holder: { name: string; wcaId: string };
  competition: { id: string; name: string; date: string };
  attempts: readonly WrAttempt[];
};

/**
 * Các bản ghi scramble/lời giải khớp đúng kỷ lục thế giới hiện tại (cùng event, loại và giá trị).
 * Kỷ lục bị phá thì không còn khớp nên tự ẩn, không hiện nhầm scramble của kỷ lục cũ.
 */
export function wrEntriesFor(
  eventId: string,
  kind: WrKind,
  valueCs: number | null | undefined,
  entries: readonly WrEntry[] = WR_RECONSTRUCTIONS
): WrEntry[] {
  if (valueCs === null || valueCs === undefined) return [];
  return entries.filter(entry => entry.eventId === eventId && entry.kind === kind && entry.valueCs === valueCs);
}

/** Lời giải chỉ gồm nước đi (bỏ chú thích `// ...`). */
export function plainSolution(solution: string): string {
  return solution
    .split("\n")
    .map(line => line.replace(/\/\/.*$/, "").trim())
    .filter(Boolean)
    .join(" ");
}

const REPLAY_EVENTS = new Set(["333", "333oh", "444", "555", "sq1"]);

/** Xoay cả khối của Square-1 viết bằng nước của chính nó: y xoay hai lớp cùng nhau, z (lật) là hai lần xoay nửa bên. */
const SQ1_ROTATIONS: Record<string, string> = {
  y: "(3,3)",
  "y'": "(-3,-3)",
  y2: "(6,6)",
  z2: "(0,0)/ (6,6)/",
  x2: "(0,0)/ (6,6)/ (6,6)",
};

/**
 * Đổi lời giải Square-1 của reco.nz (`-20/0-1/ / /-30/`, kèm xoay inspection như `z2`, `y2`) sang ký hiệu
 * `(a,b)/` của app. Xoay inspection được thay bằng các nước tương đương để khối đi đúng khung của người giải.
 * Trả về null nếu có xoay hoặc ký tự lạ mà app chưa hiểu.
 */
export function squareOneSolution(solution: string): string | null {
  const lines = solution.split("\n").map(line => line.replace(/\/\/.*$/, "").trim());
  const first = lines[0]?.split(/\s+/).filter(Boolean) ?? [];
  const rotations = first.length > 0 && first.every(token => /^[xyz](?:'|2)?$/.test(token)) ? first : [];
  const parts: string[] = [];
  for (const token of rotations) {
    const nodes = SQ1_ROTATIONS[token];
    if (!nodes) return null;
    parts.push(nodes);
  }
  const body = lines.slice(rotations.length ? 1 : 0).join(" ").replace(/\s+/g, " ").trim();
  if (/[^\d\s/-]/.test(body)) return null;
  let pending: string | null = null;
  const flush = (slash: boolean) => {
    parts.push(`${pending ?? "(0,0)"}${slash ? "/" : ""}`);
    pending = null;
  };
  for (const match of body.matchAll(/(-?\d)(-?\d)|\//g)) {
    if (match[0] === "/") flush(true);
    else {
      if (pending) flush(false);
      pending = `(${match[1]},${match[2]})`;
    }
  }
  if (pending) flush(false);
  return parts.join(" ");
}

/**
 * Link xem lại 3D. Lời giải reco.nz viết theo khung WCA và có xoay inspection ở đầu (vd `x2`, `x' z'`),
 * nên trang Xem lại dựng khối đúng khung WCA (`frame=wca`) và chạy nguyên lời giải, không thêm xoay nào.
 */
export function replayHref(eventId: string, attempt: WrAttempt): string | null {
  if (!REPLAY_EVENTS.has(eventId) || !attempt.scramble || !attempt.solution || attempt.timeCs <= 0) return null;
  const solution = eventId === "sq1" ? squareOneSolution(attempt.solution) : plainSolution(attempt.solution);
  if (!solution) return null;
  return buildReplayPath({ eventId, input: attempt.scramble, solution, elapsedMs: attempt.timeCs * 10, penalty: "none", frame: "wca", steps: attempt.solution });
}

const squashSpaces = (value: string) => value.replace(/\s+/g, " ").trim();

/**
 * Tìm lại lời giải kèm chú thích từng giai đoạn của một lượt kỷ lục từ event, scramble và lời giải trong link xem lại.
 * Dùng cho link cũ không mang tham số `steps`. Chỉ trả về khi lời giải trong link đúng là lời giải của lượt đó.
 */
export function wrStepsForLink(eventId: string, scramble: string, solution: string): string | null {
  if (!REPLAY_EVENTS.has(eventId)) return null;
  const wanted = squashSpaces(solution);
  for (const entry of WR_RECONSTRUCTIONS) {
    if (entry.eventId !== eventId) continue;
    for (const attempt of entry.attempts) {
      if (!attempt.solution || !attempt.scramble || squashSpaces(attempt.scramble) !== squashSpaces(scramble)) continue;
      const mine = eventId === "sq1" ? squareOneSolution(attempt.solution) : plainSolution(attempt.solution);
      if (mine && squashSpaces(mine) === wanted) return attempt.solution;
    }
  }
  return null;
}

/** Link mở scramble này ở trang Bấm giờ để tự giải thử. */
export function practiceHref(eventId: string, attempt: WrAttempt): string | null {
  if (!attempt.scramble || !isTimerEventId(eventId)) return null;
  return buildTimerPath(eventId, attempt.scramble);
}

export function videoHref(source: WrSource | undefined): string | null {
  return source?.videoId ? `https://www.youtube.com/watch?v=${source.videoId}` : null;
}
