import { randomInt } from "node:crypto";
import type { TimerEventId } from "../../shared/timerEvents";
import { compareMultiBlindResults, multiBlindResult, type MultiBlindResult } from "../../shared/multiBlind";

const FACES = ["U", "R", "F", "D", "L", "B"] as const;
const SUFFIXES = ["", "2", "'"] as const;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type CompetitionPenalty = "none" | "+2" | "DNF";
export type CompetitionResultValue = { elapsedMs: number; penalty: CompetitionPenalty; multiBlindScore?: number | null; multiBlindAttempted?: number | null; multiBlindSolved?: number | null };
export type CompetitionFormat = "best_of_3" | "ao5" | "ao12" | "free";

/** Phòng Multiplayer: chơi tự do, không giới hạn lượt, chỉ kết thúc khi không còn ai trong phòng. */
export const FREE_PLAY_FORMAT = "free" as const;
export const isFreePlayFormat = (format: string): boolean => format === FREE_PLAY_FORMAT;
/** Một thành viên được coi là còn trong phòng nếu có nhịp tim trong khoảng này (heartbeat 15 giây). */
export const FREE_PLAY_PRESENCE_MS = 2 * 60_000;
/** Dùng để quyết định mọi người đang online đã nộp hay chưa trước khi cho người khác mở scramble mới. */
export const ONLINE_WINDOW_MS = 20_000;
/** Khoảng cách tối thiểu giữa hai scramble của cùng một phòng. */
export const MIN_ROUND_INTERVAL_MS = 3_000;
export type CompetitionLeaderboardResult = CompetitionResultValue & { roomId: number; roomFormat: CompetitionFormat; roomEventId: string; accountId: number; displayName: string; avatarUrl: string | null; roundSequence: number };

function sameAxis(first: string, second: string) { const axis = (face: string) => face === "U" || face === "D" ? 0 : face === "R" || face === "L" ? 1 : 2; return axis(first) === axis(second); }

export function createCompetitionCode(length = 6) { return Array.from({ length }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join(""); }

export function createSharedScramble(length = 20) {
  const moves: string[] = [];
  while (moves.length < length) {
    const face = FACES[randomInt(FACES.length)];
    const previous = moves.at(-1)?.[0];
    const before = moves.at(-2)?.[0];
    if (face === previous || (previous && before && sameAxis(face, previous) && sameAxis(face, before))) continue;
    moves.push(face + SUFFIXES[randomInt(SUFFIXES.length)]);
  }
  return moves.join(" ");
}

export async function createCompetitionScramble(eventId: TimerEventId) {
  const { randomScrambleForEvent } = await import("cubing/scramble");
  return (await randomScrambleForEvent(eventId)).toString();
}

export async function createCompetitionScrambleBundle(eventId: TimerEventId, cubeCount = 1) {
  const count = eventId === "333mbf" ? Math.max(2, Math.min(99, Math.floor(cubeCount))) : 1;
  return Promise.all(Array.from({ length: count }, () => createCompetitionScramble(eventId === "333mbf" ? "333" : eventId)));
}

export function effectiveCompetitionTime(result: CompetitionResultValue) { return result.penalty === "DNF" ? null : result.elapsedMs + (result.penalty === "+2" ? 2_000 : 0); }

export function competitionAverage(results: CompetitionResultValue[], count: number) {
  if (results.length < count) return undefined;
  const values = results.slice(-count).map(effectiveCompetitionTime);
  if (values.filter((value) => value === null).length >= 2) return null;
  const sorted = values.map((value) => value ?? Number.POSITIVE_INFINITY).sort((left, right) => left - right);
  const counted = sorted.slice(1, -1);
  return counted.some((value) => !Number.isFinite(value)) ? null : counted.reduce((total, value) => total + value, 0) / counted.length;
}

export function competitionAo5(results: CompetitionResultValue[]) { return competitionAverage(results, 5); }
export function competitionAo12(results: CompetitionResultValue[]) { return competitionAverage(results, 12); }
export function competitionBestOf3(results: CompetitionResultValue[]) {
  if (results.length < 3) return undefined;
  const values = results.slice(-3).map(effectiveCompetitionTime).filter((value): value is number => value !== null);
  return values.length ? Math.min(...values) : null;
}
export function competitionFormatScore(format: CompetitionFormat, results: CompetitionResultValue[], eventId = "333") {
  if (eventId === "333mbf") return results.at(-1)?.penalty === "DNF" ? null : results.at(-1)?.multiBlindScore ?? null;
  return format === "best_of_3" ? competitionBestOf3(results) : format === "ao12" ? competitionAo12(results) : competitionAo5(results);
}
/** Số lượt tối đa của thể thức; `null` nghĩa là không giới hạn (Multiplayer). */
export function competitionRoundLimit(format: CompetitionFormat, eventId = "333"): number | null { return isFreePlayFormat(format) ? null : eventId === "333mbf" ? 1 : format === "best_of_3" ? 3 : format === "ao12" ? 12 : 5; }

/** Thời gian tốt nhất (single) hợp lệ của một người, bỏ DNF. */
export function competitionBestSingle(results: CompetitionResultValue[]) {
  const values = results.map(effectiveCompetitionTime).filter((value): value is number => value !== null);
  return values.length ? Math.min(...values) : null;
}

function multiBlindData(result: CompetitionResultValue): MultiBlindResult | null {
  if (typeof result.multiBlindAttempted !== "number" || typeof result.multiBlindSolved !== "number") return null;
  return multiBlindResult({ attempted: result.multiBlindAttempted, solved: result.multiBlindSolved }, result.elapsedMs);
}

export function compareCompetitionResults(eventId: string, left: CompetitionResultValue, right: CompetitionResultValue) {
  if (eventId === "333mbf") {
    const leftMultiBlind = multiBlindData(left);
    const rightMultiBlind = multiBlindData(right);
    if (!leftMultiBlind?.valid) return 1;
    if (!rightMultiBlind?.valid) return -1;
    return compareMultiBlindResults(leftMultiBlind, rightMultiBlind, left.elapsedMs, right.elapsedMs);
  }
  return (effectiveCompetitionTime(left) ?? Number.POSITIVE_INFINITY) - (effectiveCompetitionTime(right) ?? Number.POSITIVE_INFINITY);
}

type StandingScore = { score: number | null | undefined; best: number | null };
/**
 * So hai người theo điểm thể thức (Ao5, Ao12 hoặc single tốt nhất của Best of 3): điểm nhỏ hơn xếp trước.
 * Người có điểm là DNF (null) đứng sau người có số, người chưa đủ lượt (undefined) đứng cuối.
 * Hòa thì lấy single tốt nhất.
 */
export function compareStandingsByScore(left: StandingScore, right: StandingScore) {
  const tier = (value: StandingScore) => (typeof value.score === "number" ? 0 : value.score === null ? 1 : 2);
  if (tier(left) !== tier(right)) return tier(left) - tier(right);
  if (typeof left.score === "number" && typeof right.score === "number" && left.score !== right.score) return left.score - right.score;
  return (left.best ?? Number.POSITIVE_INFINITY) - (right.best ?? Number.POSITIVE_INFINITY);
}

export type RoomStandingInput = StandingScore & { last: CompetitionResultValue | null };
/** Thứ tự trong phòng: theo điểm thể thức; Multi-Blind vẫn xếp theo kết quả Multi-Blind của lượt cuối. */
export function compareRoomStandings(eventId: string, left: RoomStandingInput, right: RoomStandingInput) {
  if (eventId === "333mbf") return left.last && right.last ? compareCompetitionResults(eventId, left.last, right.last) : 0;
  return compareStandingsByScore(left, right);
}

export function buildCompetitionLeaderboard(results: CompetitionLeaderboardResult[]) {
  const roomResults = new Map<number, CompetitionLeaderboardResult[]>();
  for (const result of results) roomResults.set(result.roomId, [...(roomResults.get(result.roomId) ?? []), result]);
  const totals = new Map<number, { accountId: number; displayName: string; avatarUrl: string | null; points: number; wins: number; rooms: number }>();
  for (const room of Array.from(roomResults.values())) {
    if (isFreePlayFormat(room[0]?.roomFormat ?? "")) continue; // phòng Multiplayer không cộng điểm xếp hạng
    const players = new Map<number, CompetitionLeaderboardResult[]>();
    for (const result of room) players.set(result.accountId, [...(players.get(result.accountId) ?? []), result]);
    const scored = Array.from(players.entries()).map(([accountId, history]) => {
      const format = history[0].roomFormat;
      const eventId = history[0].roomEventId;
      const score = competitionFormatScore(format, history, eventId);
      const last = history.at(-1) ?? null;
      return { accountId, displayName: history[0].displayName, avatarUrl: history[0].avatarUrl, score, best: competitionBestSingle(history), last, eventId };
    }).sort((left, right) => compareRoomStandings(left.eventId, left, right));
    if (scored.length < 2) continue;
    const roomPoints = [10, 6, 4, 3, 2, 1];
    scored.forEach((player, index) => {
      const current = totals.get(player.accountId) ?? { accountId: player.accountId, displayName: player.displayName, avatarUrl: player.avatarUrl, points: 0, wins: 0, rooms: 0 };
      current.points += roomPoints[index] ?? 1;
      current.wins += index === 0 ? 1 : 0;
      current.rooms += 1;
      totals.set(player.accountId, current);
    });
  }
  return Array.from(totals.values()).sort((left, right) => right.points - left.points || right.wins - left.wins || right.rooms - left.rooms || left.displayName.localeCompare(right.displayName)).map((player, index) => ({ ...player, rank: index + 1 }));
}
