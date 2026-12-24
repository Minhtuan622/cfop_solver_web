/** Thách đấu bằng link: scramble và thời gian của những người đã chơi nằm ngay trong link, không lưu ở máy chủ. */
import { isTimerEventId, type TimerEventId } from "@/lib/timerEvents";
import { cleanScramble } from "@/lib/timerLink";
import { readStoredValue, writeStoredValue } from "@/lib/browserStorage";

export const MAX_CHALLENGERS = 10;
export const MAX_NAME = 24;

export type ChallengePenalty = "none" | "+2" | "DNF";
export type ChallengeResult = { name: string; ms: number; penalty: ChallengePenalty };
export type Challenge = { eventId: TimerEventId; scramble: string; results: ChallengeResult[] };

export const cleanName = (raw: string) => raw.replace(/[~\p{C}]/gu, "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME);

export const challengeTime = (result: Pick<ChallengeResult, "ms" | "penalty">) =>
  result.penalty === "DNF" ? Infinity : result.ms + (result.penalty === "+2" ? 2000 : 0);

export function buildChallengePath({ eventId, scramble, results }: Challenge): string {
  const params = new URLSearchParams({ event: eventId, scramble });
  for (const result of results.slice(-MAX_CHALLENGERS)) {
    params.append("r", [cleanName(result.name), Math.round(result.ms), result.penalty === "none" ? "" : result.penalty].join("~"));
  }
  return `/challenge?${params.toString()}`;
}

function parseResult(raw: string): ChallengeResult | null {
  const [name, ms, penalty] = raw.split("~");
  const clean = cleanName(name ?? "");
  if (!clean || !ms || !/^\d{1,8}$/.test(ms)) return null;
  return { name: clean, ms: Number(ms), penalty: penalty === "+2" || penalty === "DNF" ? penalty : "none" };
}

export function parseChallengeLink(search: string): Challenge | null {
  const params = new URLSearchParams(search);
  const eventId = params.get("event");
  const scramble = cleanScramble(params.get("scramble") ?? "");
  if (!isTimerEventId(eventId) || !scramble) return null;
  const results = params.getAll("r").slice(-MAX_CHALLENGERS).map(parseResult).filter((item): item is ChallengeResult => item !== null);
  return { eventId, scramble, results };
}

/** Nhanh nhất đứng đầu, DNF đứng cuối. */
export const rankResults = (results: readonly ChallengeResult[]) => [...results].sort((a, b) => challengeTime(a) - challengeTime(b));

const MINE_KEY = "cfop-challenge-mine-v1";
const NAME_KEY = "cfop-challenge-name";
const MAX_SAVED = 30;

type Saved = { id: string; ms: number; penalty: ChallengePenalty };

const idOf = (challenge: Pick<Challenge, "eventId" | "scramble">) => `${challenge.eventId} ${challenge.scramble}`;

function readSaved(): Saved[] {
  try {
    const value: unknown = JSON.parse(readStoredValue(MINE_KEY) ?? "[]");
    return Array.isArray(value)
      ? value.filter((item): item is Saved => Boolean(item) && typeof item.id === "string" && Number.isFinite(item.ms))
      : [];
  } catch {
    return [];
  }
}

/** Lượt đầu tiên của mình cho scramble này: tải lại trang không được giải lại lấy số đẹp hơn. */
export const readMine = (challenge: Pick<Challenge, "eventId" | "scramble">) =>
  readSaved().find(item => item.id === idOf(challenge)) ?? null;

export function saveMine(challenge: Pick<Challenge, "eventId" | "scramble">, ms: number, penalty: ChallengePenalty) {
  const id = idOf(challenge);
  const rest = readSaved().filter(item => item.id !== id);
  writeStoredValue(MINE_KEY, JSON.stringify([{ id, ms, penalty }, ...rest].slice(0, MAX_SAVED)));
}

export const readChallengeName = () => cleanName(readStoredValue(NAME_KEY) ?? "");
export const saveChallengeName = (name: string) => void writeStoredValue(NAME_KEY, cleanName(name));
