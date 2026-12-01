import { buildReplayPath } from "@/lib/replayLink";
import { buildTimerPath } from "@/lib/timerLink";
import { isTimerEventId } from "@/lib/timerEvents";
import { readSolverSettings } from "@/lib/appSettings";
import { wcaSolutionToStudio } from "@/lib/scrambleOrientation";
import type { CrossColor } from "@/lib/solverRuntime";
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

const REPLAY_EVENTS = new Set(["333", "333oh"]);

/** Link xem lại 3D: chỉ cho 3×3 và 3×3 một tay, nơi trang Xem lại đọc được ký hiệu của reco.nz. */
export function replayHref(
  eventId: string,
  attempt: WrAttempt,
  crossColor: CrossColor = readSolverSettings().crossColor
): string | null {
  if (!REPLAY_EVENTS.has(eventId) || !attempt.scramble || !attempt.solution || attempt.timeCs <= 0) return null;
  // Lời giải reco.nz ở khung WCA; khối 3D của app dựng theo khung riêng nên phải đổi nước đi cho khớp.
  const solution = wcaSolutionToStudio(plainSolution(attempt.solution), crossColor);
  if (!solution) return null;
  return buildReplayPath({ eventId, input: attempt.scramble, solution, elapsedMs: attempt.timeCs * 10, penalty: "none" });
}

/** Link mở scramble này ở trang Bấm giờ để tự giải thử. */
export function practiceHref(eventId: string, attempt: WrAttempt): string | null {
  if (!attempt.scramble || !isTimerEventId(eventId)) return null;
  return buildTimerPath(eventId, attempt.scramble);
}

export function videoHref(source: WrSource | undefined): string | null {
  return source?.videoId ? `https://www.youtube.com/watch?v=${source.videoId}` : null;
}
