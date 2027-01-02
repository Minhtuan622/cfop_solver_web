import { TRPCError } from "@trpc/server";
import {
  PODIUM_COUNTRY,
  PODIUM_SIZE,
  podiumLockAt,
  samePerson,
  scorePodium,
  type PodiumPerson,
  type PodiumPlace,
} from "../../shared/podium";
import type { WcaLiveRow } from "../../shared/wcaLive";
import {
  openPodiumContests,
  pendingPodiumEvents,
  podiumContestTotals,
  savePodiumContest,
  savePodiumPick,
  savePodiumScores,
  settlePodiumContest,
  unscoredPodiumPicks,
} from "../db";
import { queueNotification } from "./notifications";
import {
  getLiveFinalRounds,
  getLiveRoundResults,
  getWcaCompetitionInfo,
  getWcaCompetitionResults,
  getWcaCompetitionSchedule,
  getWcaPsychSheet,
  WcaApiError,
  type WcaCallerKey,
  type WcaCompetitionResults,
} from "./wcaApi";

export const NOT_VN = "Chỉ đoán được giải ở Việt Nam.";
export const LOCKED = "Giải đã bắt đầu nên không đoán được nữa.";
export const UNKNOWN_PICK = "Chỉ chọn được người có tên trong danh sách đăng ký, ba người khác nhau.";
export const NO_EVENT = "Giải này không có nội dung đó.";

const SETTLE_JOB_KEY = "podium-job";
const DAY_MS = 24 * 60 * 60 * 1000;
/** Quá từng này ngày sau giải mà vẫn thiếu kết quả (vòng bị huỷ, giải bị huỷ) thì thôi chờ. */
export const GIVE_UP_DAYS = 30;
export const PODIUM_SWEEP_MS = 10 * 60 * 1000;

/** Thông tin giải và giờ khoá. Lịch lỗi thì tạm khoá theo ngày khai mạc. */
export async function loadPodiumCompetition(competitionId: string, caller: WcaCallerKey) {
  const info = await getWcaCompetitionInfo(competitionId, caller);
  if (info.countryIso2 !== PODIUM_COUNTRY || info.cancelledAt) throw new TRPCError({ code: "BAD_REQUEST", message: NOT_VN });
  const schedule = await getWcaCompetitionSchedule(competitionId, null, caller).catch(error => {
    if (error instanceof WcaApiError) return null;
    throw error;
  });
  return { info, lockAt: podiumLockAt(info.startDate, schedule?.activities ?? []) };
}

export async function submitPodiumPick(
  input: { accountId: number; competitionId: string; eventId: string; picks: PodiumPerson[] },
  caller: WcaCallerKey,
  now: number = Date.now()
) {
  const { info, lockAt } = await loadPodiumCompetition(input.competitionId, caller);
  if (now >= lockAt) throw new TRPCError({ code: "BAD_REQUEST", message: LOCKED });
  if (!info.eventIds.includes(input.eventId)) throw new TRPCError({ code: "BAD_REQUEST", message: NO_EVENT });
  const sheet = await getWcaPsychSheet(info.id, input.eventId, caller);
  const chosen: PodiumPerson[] = [];
  for (const pick of input.picks) {
    const row = sheet.rows.find(candidate => samePerson(candidate, pick));
    if (!row || chosen.some(other => samePerson(other, row))) throw new TRPCError({ code: "BAD_REQUEST", message: UNKNOWN_PICK });
    chosen.push({ name: row.name, wcaId: row.wcaId });
  }
  if (chosen.length !== PODIUM_SIZE) throw new TRPCError({ code: "BAD_REQUEST", message: UNKNOWN_PICK });
  const contest = await savePodiumContest({
    competitionId: info.id,
    name: info.name.slice(0, 120),
    startDate: info.startDate,
    endDate: info.endDate,
    lockAt,
  });
  await savePodiumPick({ contestId: contest.id, eventId: input.eventId, accountId: input.accountId, picks: chosen });
  return { picks: chosen };
}

/** Podium từ bảng WCA Live của vòng chung kết: chỉ người có hạng 1 tới 3 và có ít nhất một lượt thành công. */
export function livePodium(rows: readonly WcaLiveRow[]): PodiumPlace[] {
  return rows.flatMap(row =>
    row.position !== null && row.position <= PODIUM_SIZE && row.best && row.best !== "DNF" && row.best !== "DNS"
      ? [{ name: row.name, wcaId: row.wcaId ?? null, position: row.position }]
      : []
  );
}

/** Podium từ kết quả chính thức: vòng chung kết ("f", hoặc "c" khi có cut-off). */
export function officialPodium(results: WcaCompetitionResults, eventId: string): PodiumPlace[] {
  const final = results.events.find(event => event.eventId === eventId)?.rounds.find(round => round.roundTypeId === "f" || round.roundTypeId === "c");
  return (final?.rows ?? []).flatMap(row =>
    row.pos !== null && row.pos <= PODIUM_SIZE && (row.best ?? 0) > 0 ? [{ name: row.name, wcaId: row.wcaId, position: row.pos }] : []
  );
}

const dayEnd = (date: string) => Date.parse(`${date}T23:59:59+07:00`);
const quiet = <T>(promise: Promise<T>) =>
  promise.catch(error => {
    if (error instanceof WcaApiError) return null;
    throw error;
  });

async function scoreEvent(contestId: number, eventId: string, podium: PodiumPlace[], now: number) {
  const picks = await unscoredPodiumPicks(contestId, eventId);
  const scores = picks.map(pick => ({ accountId: pick.accountId, ...scorePodium(pick.picks, podium) }));
  // Đồng hạng nhiều thì cắt bớt cho vừa cột; điểm đã tính trên danh sách đầy đủ.
  await savePodiumScores(contestId, eventId, podium.slice(0, 6), scores, now);
}

/** Báo tổng điểm cho từng người đã đoán, mỗi người một thông báo cho một giải. */
async function notifyScores(contest: { id: number; name: string }) {
  for (const total of await podiumContestTotals(contest.id))
    queueNotification({
      kind: "prediction",
      actorId: total.accountId,
      recipients: [total.accountId],
      refId: contest.id,
      snippet: `${contest.name} · +${total.points}`,
    });
}

/** Chấm những nội dung đã có kết quả của các giải đã khoá dự đoán. */
export async function settlePodiumContests(caller: WcaCallerKey = SETTLE_JOB_KEY, now: number = Date.now()) {
  for (const contest of await openPodiumContests(now)) {
    let pending = await pendingPodiumEvents(contest.id);
    if (pending.length) {
      const finals = await quiet(getLiveFinalRounds(contest.competitionId, caller));
      for (const final of finals ?? []) {
        if (!final.finished || !pending.includes(final.eventId)) continue;
        const round = await quiet(getLiveRoundResults(final.roundId, final.eventId, caller, contest.competitionId, { combined: true }));
        const podium = round ? livePodium(round.rows) : [];
        if (!podium.length) continue;
        await scoreEvent(contest.id, final.eventId, podium, now);
        pending = pending.filter(eventId => eventId !== final.eventId);
      }
    }
    // Giải không dùng WCA Live hoặc còn vòng chưa đóng: hết ngày thi thì lấy kết quả chính thức.
    if (pending.length && now > dayEnd(contest.endDate)) {
      const results = await quiet(getWcaCompetitionResults(contest.competitionId, caller));
      for (const eventId of results ? [...pending] : []) {
        const podium = officialPodium(results!, eventId);
        if (!podium.length) continue;
        await scoreEvent(contest.id, eventId, podium, now);
        pending = pending.filter(other => other !== eventId);
      }
    }
    const done = !pending.length && now > contest.lockAt;
    if (done || now > dayEnd(contest.endDate) + GIVE_UP_DAYS * DAY_MS) {
      if (await settlePodiumContest(contest.id, now)) await notifyScores(contest);
    }
  }
}

export function startPodiumScheduler(intervalMs = PODIUM_SWEEP_MS): () => void {
  let running = false;
  const tick = () => {
    if (running) return;
    running = true;
    settlePodiumContests()
      .catch(error => console.warn("[Podium] Sweep failed:", error))
      .finally(() => {
        running = false;
      });
  };
  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  const first = setTimeout(tick, 60_000);
  first.unref?.();
  return () => {
    clearInterval(timer);
    clearTimeout(first);
  };
}
