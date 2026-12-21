import { listFriendIds, topDailyResults } from "../db";
import { timerEventLabel, isTimerEventId } from "../../shared/timerEvents";
import { queueNotification, type NotifyEvent } from "./notifications";

type Penalty = "none" | "+2" | "DNF";

function rankMs(elapsedMs: number, penalty: Penalty) {
  if (penalty === "DNF") return Number.POSITIVE_INFINITY;
  return penalty === "+2" ? elapsedMs + 2_000 : elapsedMs;
}

/** 8.12, 1:05.40: đủ gọn để nằm trong một dòng thông báo. */
export function shortSolveTime(ms: number) {
  const total = Math.round(ms / 10);
  const centis = total % 100;
  const seconds = Math.floor(total / 100) % 60;
  const minutes = Math.floor(total / 6000);
  const cs = String(centis).padStart(2, "0");
  return minutes ? `${minutes}:${String(seconds).padStart(2, "0")}.${cs}` : `${seconds}.${cs}`;
}

/** Số bạn tối đa được báo trong một lần nộp, để người có rất nhiều bạn không tạo cả nghìn dòng một lúc. */
export const DAILY_BEATEN_MAX = 200;

type Deps = { listFriendIds: typeof listFriendIds; topDailyResults: typeof topDailyResults };

/** Bạn bè đã nộp hôm nay (cùng nội dung) mà chậm hơn lượt vừa nộp: báo cho họ biết vừa bị vượt. */
export async function notifyFriendsBeaten(
  input: { accountId: number; dateKey: string; eventId: string; elapsedMs: number; penalty: Penalty },
  send: (event: NotifyEvent) => void = queueNotification,
  deps: Deps = { listFriendIds, topDailyResults },
): Promise<NotifyEvent | null> {
  const mine = rankMs(input.elapsedMs, input.penalty);
  if (!Number.isFinite(mine)) return null;
  const friends = await deps.listFriendIds(input.accountId);
  if (!friends.length) return null;
  const rows = await deps.topDailyResults(input.dateKey, input.eventId, 1_000, friends);
  const beaten = rows.filter(row => rankMs(row.elapsedMs, row.penalty) > mine).slice(0, DAILY_BEATEN_MAX);
  if (!beaten.length) return null;
  const label = isTimerEventId(input.eventId) ? timerEventLabel(input.eventId, "vi") : input.eventId;
  const event: NotifyEvent = {
    kind: "daily_beaten",
    actorId: input.accountId,
    recipients: beaten.map(row => row.accountId),
    snippet: `${label} · ${shortSolveTime(mine)}${input.penalty === "+2" ? "+" : ""}`,
  };
  send(event);
  return event;
}
