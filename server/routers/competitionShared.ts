import { TRPCError } from "@trpc/server";
import { publicProcedure } from "../_core/trpc";
import { compareRoomStandings, competitionBestSingle, competitionFormatScore, competitionRoundLimit, FREE_PLAY_PRESENCE_MS, isFreePlayFormat, ONLINE_WINDOW_MS, type CompetitionFormat } from "../services/competition";
import { publishCompetitionEvent } from "../services/competitionEventBus";
import { finishCompetitionRound, finishCompetitionRoom, findCompetitionMember, findCompetitionRoomByCode, findLatestCompetitionModerationLog, getCompetitionActiveRound, listCompetitionMembers, listCompetitionMembersForRooms, listCompetitionMessages, listCompetitionModerationLogs, listCompetitionResults, listCompetitionResultsForRooms, listFinishedCompetitionRoomsForAccount, touchCompetitionMember } from "../db";
import { parseIntegrityFlags } from "../services/competitionIntegrity";
import { LATEST_MESSAGES_LIMIT } from "./competitionState";
import { findCompetitionGuest } from "../db";
import { hashGuestToken, readGuestToken } from "../services/roomGuests";
import type { TrpcContext } from "../_core/context";

type CompetitionResultRow = Awaited<ReturnType<typeof listCompetitionResults>>[number];

export function normalizeRoomCode(value: string) { return value.toUpperCase().replace(/[^A-Z0-9]/g, ""); }
export function roomError() { return new TRPCError({ code: "NOT_FOUND", message: "Không tìm thấy phòng thi đấu này." }); }
export async function requireCompetitionRoom(code: string) { const room = await findCompetitionRoomByCode(normalizeRoomCode(code)); if (!room) throw roomError(); return room; }
export async function requireCompetitionMember(roomId: number, accountId: number) { const member = await findCompetitionMember(roomId, accountId); if (!member) throw new TRPCError({ code: "FORBIDDEN", message: "Bạn chưa tham gia phòng này." }); if (member.removedAt) throw new TRPCError({ code: "FORBIDDEN", message: "Bạn đã bị quản trị viên loại khỏi phòng." }); return member; }

/** Thủ tục trong phòng: phải có tài khoản hoặc mã giữ chỗ của khách, chặn từ trước khi tra phòng. */
export const participantProcedure = publicProcedure.use(({ ctx, next }) => {
  if (!ctx.cfopAccount && !readGuestToken(ctx.req))
    throw new TRPCError({ code: "UNAUTHORIZED", message: "CFOP_ACCOUNT_REQUIRED" });
  return next();
});

/**
 * Ai đang gọi trong phòng này: tài khoản (số dương) hoặc khách của phòng Multiplayer (số âm).
 * Đăng nhập rồi thì tính theo tài khoản. Phòng Thi đấu không bao giờ nhận khách.
 */
export async function roomParticipantId(ctx: TrpcContext, room: { id: number; format: string }) {
  if (ctx.cfopAccount) return ctx.cfopAccount.id;
  const token = readGuestToken(ctx.req);
  const guest = token && isFreePlayFormat(room.format) ? await findCompetitionGuest(room.id, hashGuestToken(token)) : null;
  if (!guest) throw new TRPCError({ code: "UNAUTHORIZED", message: "CFOP_ACCOUNT_REQUIRED" });
  return -guest.id;
}

type RoomFormatInfo = { format: CompetitionFormat; eventId: string };

function buildRoomPlayers(room: RoomFormatInfo, members: Awaited<ReturnType<typeof listCompetitionMembers>>, results: Awaited<ReturnType<typeof listCompetitionResults>>, activeRound: Awaited<ReturnType<typeof getCompetitionActiveRound>> | null) {
  return members.filter((member) => member.role === "player").map((member) => {
    const history = results.filter((result) => result.accountId === member.accountId);
    const lastResult = history.at(-1) ?? null;
    const currentResult = activeRound ? history.find((result) => result.roundId === activeRound.id) ?? null : null;
    const score = competitionFormatScore(room.format, history.map((result) => ({ elapsedMs: result.elapsedMs, penalty: result.penalty, multiBlindScore: result.multiBlindScore, multiBlindAttempted: result.multiBlindAttempted, multiBlindSolved: result.multiBlindSolved })), room.eventId);
    const best = competitionBestSingle(history.map((result) => ({ elapsedMs: result.elapsedMs, penalty: result.penalty })));
    return { ...member, solves: history.length, score, best, lastResult: lastResult ? { elapsedMs: lastResult.elapsedMs, penalty: lastResult.penalty, multiBlindAttempted: lastResult.multiBlindAttempted, multiBlindSolved: lastResult.multiBlindSolved, multiBlindScore: lastResult.multiBlindScore, roundSequence: lastResult.roundSequence } : null, currentResult: currentResult ? { elapsedMs: currentResult.elapsedMs, inspectionMs: currentResult.inspectionMs, penalty: currentResult.penalty, multiBlindAttempted: currentResult.multiBlindAttempted, multiBlindSolved: currentResult.multiBlindSolved, multiBlindScore: currentResult.multiBlindScore, submittedAt: currentResult.submittedAt } : null };
  });
}

function rankRoomPlayers<T extends ReturnType<typeof buildRoomPlayers>[number]>(room: RoomFormatInfo, players: T[]) {
  return [...players].filter((player) => player.lastResult).sort((left, right) => compareRoomStandings(room.eventId, { score: left.score, best: left.best, last: left.lastResult }, { score: right.score, best: right.best, last: right.lastResult })).map((player, index) => ({ ...player, rank: index + 1 }));
}

export async function competitionRoomState(code: string, accountId: number, options: { includeResults?: boolean } = {}) {
  let room = await requireCompetitionRoom(code);
  const removedMembership = await findCompetitionMember(room.id, accountId);
  if (removedMembership?.removedAt) {
    const removal = await findLatestCompetitionModerationLog(room.id, accountId);
    if (!removal && isFreePlayFormat(room.format))
      throw new TRPCError({ code: "FORBIDDEN", message: "Chủ phòng đã mời bạn ra khỏi phòng." });
    const reason = removal?.reason ?? "Không có lý do được lưu.";
    throw new TRPCError({ code: "FORBIDDEN", message: `Bạn đã bị quản trị viên loại khỏi phòng. Lý do: ${reason}` });
  }
  const membership = await requireCompetitionMember(room.id, accountId);
  if (isFreePlayFormat(room.format) && room.status !== "finished") {
    // Multiplayer chỉ kết thúc khi không còn ai trong phòng: không thành viên nào có nhịp tim gần đây.
    const roomMembers = await listCompetitionMembers(room.id);
    const cutoff = Date.now() - FREE_PLAY_PRESENCE_MS;
    if (!roomMembers.some((member) => member.lastSeen.getTime() >= cutoff)) {
      const open = await getCompetitionActiveRound(room.id);
      if (open) await finishCompetitionRound(open.id);
      await finishCompetitionRoom(room.id);
      publishCompetitionEvent(room.id, "room");
      room = { ...room, status: "finished" };
    }
  }
  await touchCompetitionMember(room.id, accountId);
  const [members, activeRound, results, messages, moderationLogs] = await Promise.all([listCompetitionMembers(room.id), getCompetitionActiveRound(room.id), listCompetitionResults(room.id), listCompetitionMessages(room.id, LATEST_MESSAGES_LIMIT), listCompetitionModerationLogs(room.id)]);
  const players = buildRoomPlayers(room, members, results, activeRound);
  const standings = rankRoomPlayers(room, players);
  const scrambleBundle = activeRound && Array.isArray(activeRound.scrambleBundle) ? activeRound.scrambleBundle.filter((value): value is string => typeof value === "string") : [];
  const isStaff = room.hostAccountId === accountId || membership.role === "moderator";
  const integrityFlags = isStaff
    ? results.flatMap((result) => {
        const flags = parseIntegrityFlags(result.integrityFlags);
        return flags.length ? [{ accountId: result.accountId, displayName: result.displayName, roundSequence: result.roundSequence, elapsedMs: result.elapsedMs, penalty: result.penalty, flags }] : [];
      })
    : [];
  const publicResults = results.map(({ integrityFlags: _flags, ...result }) => result);
  const nowMs = Date.now();
  const onlinePlayers = members.filter((member) => member.role === "player" && (member.accountId === accountId || member.lastSeen.getTime() >= nowMs - ONLINE_WINDOW_MS));
  const everyoneSubmitted = !activeRound || onlinePlayers.every((member) => results.some((result) => result.roundId === activeRound.id && result.accountId === member.accountId));
  const canStartRound = room.status !== "finished" && (room.hostAccountId === accountId || (isFreePlayFormat(room.format) && membership.role === "player" && everyoneSubmitted));
  const onlineSpectators = members.filter((member) => member.role !== "player" && member.lastSeen.getTime() >= Date.now() - 20_000);
  return { viewerId: accountId, room, members, isHost: room.hostAccountId === accountId, isSpectator: membership.role !== "player", isModerator: membership.role === "moderator", onlineSpectatorCount: onlineSpectators.length, onlineSpectators, roundLimit: competitionRoundLimit(room.format, room.eventId), canStartRound, activeRound: activeRound ? { id: activeRound.id, sequence: activeRound.sequence, scramble: activeRound.scramble, scrambleBundle, startedAt: activeRound.startedAt } : null, players, standings, ...(options.includeResults ? { results: publicResults } : {}), messages, moderationLogs: isStaff ? moderationLogs : [], integrityFlags };
}

/** Bảng xếp hạng cuối của một phòng (mọi vòng), dùng khi phòng vừa kết thúc. */
export async function finalRoomStandings(room: RoomFormatInfo & { id: number }) {
  const [members, results] = await Promise.all([listCompetitionMembers(room.id), listCompetitionResults(room.id)]);
  return rankRoomPlayers(room, buildRoomPlayers(room, members, results, null));
}

export async function competitionHistory(accountId: number) {
  const rooms = await listFinishedCompetitionRoomsForAccount(accountId);
  if (rooms.length === 0) return [];
  // Phòng đã kết thúc không cần tin nhắn, nhật ký kiểm duyệt hay cập nhật lastSeen: lấy thành viên và kết quả của mọi phòng bằng hai truy vấn.
  const roomIds = rooms.map(({ room }) => room.id);
  const [members, results] = await Promise.all([listCompetitionMembersForRooms(roomIds), listCompetitionResultsForRooms(roomIds)]);
  return rooms.map(({ room }) => {
    const roomMembers = members.filter((member) => member.roomId === room.id).map(({ roomId: _roomId, ...member }) => member);
    const roomResults = results.filter((result) => result.roomId === room.id);
    const standings = rankRoomPlayers(room, buildRoomPlayers(room, roomMembers, roomResults, null));
    const mine = standings.find((player) => player.accountId === accountId);
    return { room, roundLimit: competitionRoundLimit(room.format, room.eventId), standings, myRank: mine?.rank ?? null, myScore: mine?.score };
  });
}

export function standingsFromResults(format: CompetitionFormat, eventId: string, results: CompetitionResultRow[]) {
  const players = new Map<number, CompetitionResultRow[]>();
  for (const result of results) players.set(result.accountId, [...(players.get(result.accountId) ?? []), result]);
  return Array.from(players.entries()).map(([accountId, history]) => {
    const lastResult = history.at(-1) ?? null;
    const score = competitionFormatScore(format, history.map((result) => ({ elapsedMs: result.elapsedMs, penalty: result.penalty, multiBlindScore: result.multiBlindScore, multiBlindAttempted: result.multiBlindAttempted, multiBlindSolved: result.multiBlindSolved })), eventId);
    const best = competitionBestSingle(history.map((result) => ({ elapsedMs: result.elapsedMs, penalty: result.penalty })));
    return { accountId, displayName: history[0].displayName, avatarUrl: history[0].avatarUrl, solves: history.length, score, best, lastResult: lastResult ? { elapsedMs: lastResult.elapsedMs, inspectionMs: lastResult.inspectionMs, penalty: lastResult.penalty, multiBlindAttempted: lastResult.multiBlindAttempted, multiBlindSolved: lastResult.multiBlindSolved, multiBlindScore: lastResult.multiBlindScore, submittedAt: lastResult.submittedAt, roundSequence: lastResult.roundSequence } : null, history };
  }).filter((player) => player.lastResult).sort((left, right) => compareRoomStandings(eventId, { score: left.score, best: left.best, last: left.lastResult }, { score: right.score, best: right.best, last: right.lastResult })).map((player, index) => ({ ...player, rank: index + 1 }));
}

export function leaderboardRange(period: "week" | "month", now = new Date()) {
  const endAt = new Date(now); const startAt = new Date(now);
  if (period === "month") startAt.setUTCDate(1); else { const day = startAt.getUTCDay() || 7; startAt.setUTCDate(startAt.getUTCDate() - day + 1); }
  startAt.setUTCHours(0, 0, 0, 0); return { startAt, endAt };
}
