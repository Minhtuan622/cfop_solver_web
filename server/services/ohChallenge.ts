import { OH_CHALLENGE_ATTEMPTS, OH_CHALLENGE_EVENT } from "../../shared/ohChallenge";
import { insertOhWeekScramblesIfAbsent, listOhWeekScrambles, ohScrambleKey } from "../db";
import { createCompetitionScramble } from "./competition";
import { seededDailyScramble } from "./dailyScramble";

const inFlight = new Map<string, Promise<string[]>>();
const cache = new Map<string, string[]>();

function ordered(rows: readonly { eventId: string; scramble: string }[]) {
  const found = Array.from({ length: OH_CHALLENGE_ATTEMPTS }, (_, index) => rows.find(row => row.eventId === ohScrambleKey(index))?.scramble);
  return found.every(Boolean) ? (found as string[]) : null;
}

/**
 * 5 scramble chuẩn WCA của tuần: tạo một lần rồi lưu vào DB để mọi máy chủ và mọi nhóm thấy giống nhau.
 * Sau lần đọc đầu, máy chủ giữ trong bộ nhớ cả tuần nên không phải hỏi DB nữa.
 */
export async function ohWeekScrambles(weekStart: string): Promise<string[]> {
  const cached = cache.get(weekStart);
  if (cached) return cached;
  const running = inFlight.get(weekStart);
  if (running) return running;
  const task = (async () => {
    const existing = ordered(await listOhWeekScrambles(weekStart));
    if (existing) return existing;
    const generated = await Promise.all(Array.from({ length: OH_CHALLENGE_ATTEMPTS }, async (_, index) => {
      try {
        return await createCompetitionScramble(OH_CHALLENGE_EVENT);
      } catch {
        return seededDailyScramble(`${weekStart}#${index + 1}`, OH_CHALLENGE_EVENT);
      }
    }));
    await insertOhWeekScramblesIfAbsent(weekStart, generated);
    return ordered(await listOhWeekScrambles(weekStart)) ?? generated;
  })()
    .then(scrambles => {
      // Chỉ giữ tuần hiện tại và tuần trước, tránh phình bộ nhớ.
      if (cache.size > 2) cache.delete(cache.keys().next().value!);
      cache.set(weekStart, scrambles);
      return scrambles;
    })
    .finally(() => inFlight.delete(weekStart));
  inFlight.set(weekStart, task);
  return task;
}
