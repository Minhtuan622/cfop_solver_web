import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { cfopAccountProcedure } from "../_core/trpc";
import { competitionRoundLimit, createCompetitionScrambleBundle, isFreePlayFormat, MIN_ROUND_INTERVAL_MS, ONLINE_WINDOW_MS } from "../services/competition";
import {
  createCompetitionMessage,
  findCompetitionResult,
  finishCompetitionRoom,
  finishCompetitionRound,
  getCompetitionActiveRound,
  getCompetitionRound,
  listCompetitionMembers,
  listCompetitionResults,
  startCompetitionRound,
  submitCompetitionResult,
} from "../db";
import { isTimerEventId, DEFAULT_TIMER_EVENT } from "../../shared/timerEvents";
import { multiBlindResult } from "../../shared/multiBlind";
import {
  competitionIntegrityFlags,
  isBelowHardFloor,
  serializeIntegrityFlags,
} from "../services/competitionIntegrity";
import { publishCompetitionEvent } from "../services/competitionEventBus";
import {
  messageInput,
  resultInput,
  roomCodeInput,
} from "./inputs";
import { finalRoomStandings, requireCompetitionMember, requireCompetitionRoom } from "./competitionShared";
import { postCompetitionFinished } from "../services/feedAchievements";
import {
  leaderboardCache,
  chatLimiter,
  chatRateKey,
  roundStartLimiter,
  roundStartRateKey,
} from "./competitionState";

export const roundProcedures = {
  startRound: cfopAccountProcedure
    .input(roomCodeInput.extend({ expectedRound: z.object({ roomId: z.number().int().positive(), sequence: z.number().int().nonnegative() }).optional() }))
    .mutation(async ({ ctx, input }) => {
      const room = await requireCompetitionRoom(input.code);
      const free = isFreePlayFormat(room.format);
      if (room.status === "finished")
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: free
            ? "Phòng Multiplayer đã kết thúc vì không còn ai trong phòng."
            : "Thể thức này đã kết thúc. Hãy tạo phòng mới để thi tiếp.",
        });
      const isHost = room.hostAccountId === ctx.cfopAccount.id;
      if (!isHost && !free)
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Chỉ chủ phòng được bắt đầu lượt mới.",
        });
      const members = await listCompetitionMembers(room.id);
      if (!isHost) {
        // Multiplayer: người thi nào cũng mở được scramble mới, nhưng chỉ khi mọi người đang online đã nộp.
        const me = members.find(member => member.accountId === ctx.cfopAccount.id);
        if (!me || me.role !== "player")
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Người xem không thể mở scramble mới.",
          });
        const open = await getCompetitionActiveRound(room.id);
        if (open) {
          const results = await listCompetitionResults(room.id);
          const waiting = members.some(
            member =>
              member.role === "player" &&
              member.accountId !== ctx.cfopAccount.id &&
              member.lastSeen.getTime() >= Date.now() - ONLINE_WINDOW_MS &&
              !results.some(result => result.roundId === open.id && result.accountId === member.accountId)
          );
          const submitted = results.some(result => result.roundId === open.id && result.accountId === ctx.cfopAccount.id);
          if (waiting || !submitted)
            throw new TRPCError({
              code: "CONFLICT",
              message: "Còn người chưa nộp kết quả lượt này. Hãy chờ họ nộp xong.",
            });
        }
      }
      if (members.filter(member => member.role === "player").length < (free ? 1 : 2))
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cần ít nhất 2 người thi trong phòng để bắt đầu thi đấu.",
        });
      if (input.expectedRound && (input.expectedRound.roomId !== room.id || input.expectedRound.sequence !== room.currentRound))
        throw new TRPCError({ code: "CONFLICT", message: "Scramble mới đã được mở rồi." });
      const limit = competitionRoundLimit(room.format, room.eventId);
      if (limit !== null && room.currentRound >= limit)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Đã đủ số lượt của thể thức này. Hãy hoàn tất phòng để chốt bảng xếp hạng.",
        });
      if (free) {
        const rate = roundStartLimiter.consume(roundStartRateKey(room.id), { limit: 1, windowMs: MIN_ROUND_INTERVAL_MS });
        if (!rate.allowed)
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: "Vừa có scramble mới. Hãy chờ vài giây rồi mở tiếp.",
          });
      }
      // Tạo scramble trước: nếu thất bại, lượt đang mở vẫn nhận được kết quả.
      const eventId = isTimerEventId(room.eventId)
        ? room.eventId
        : DEFAULT_TIMER_EVENT;
      const scrambleBundle = await createCompetitionScrambleBundle(
        eventId,
        room.multiBlindCubes
      );
      const round = await startCompetitionRound(
        room.id,
        (input.expectedRound?.sequence ?? room.currentRound) + 1,
        scrambleBundle[0] ?? "",
        eventId === "333mbf" ? scrambleBundle : undefined
      );
      if (!round) {
        // Hai người cùng bấm một lúc: chỉ có một lượt mang số thứ tự này.
        throw new TRPCError({
          code: "CONFLICT",
          message: "Scramble mới đã được mở rồi.",
        });
      }
      publishCompetitionEvent(room.id, "round");
      return {
        sequence: round.sequence,
        scramble: round.scramble,
        scrambleBundle,
      };
    }),
  submit: cfopAccountProcedure
    .input(resultInput)
    .mutation(async ({ ctx, input }) => {
      const room = await requireCompetitionRoom(input.code);
      const membership = await requireCompetitionMember(
        room.id,
        ctx.cfopAccount.id
      );
      if (membership.role !== "player")
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Người xem chỉ có thể theo dõi, không thể nộp kết quả.",
        });
      const activeRound = await getCompetitionActiveRound(room.id);
      if (!activeRound)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Phòng chưa có lượt thi đấu đang mở.",
        });
      // Nhận cả lượt liền trước: người giải xong chưa kịp nộp thì scramble mới đã mở.
      const round =
        activeRound.id === input.roundId
          ? activeRound
          : await getCompetitionRound(room.id, activeRound.sequence - 1);
      if (round?.id !== input.roundId)
        throw new TRPCError({
          code: "CONFLICT",
          message:
            "Lượt thi đấu đã chuyển. Hãy đồng bộ lại phòng trước khi nộp kết quả.",
        });
      if (await findCompetitionResult(round.id, ctx.cfopAccount.id))
        throw new TRPCError({
          code: "CONFLICT",
          message: "Bạn đã nộp kết quả cho lượt này.",
        });
      if (input.penalty !== "DNF" && isBelowHardFloor(room.eventId, input.elapsedMs))
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Thời gian giải quá ngắn để có thể thật. Nếu lỡ tay bấm dừng, chọn DNF rồi nộp.",
        });
      const isMultiBlind = room.eventId === "333mbf";
      if (isMultiBlind && !input.multiBlind)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cần nhập số khối MBLD giải đúng.",
        });
      if (isMultiBlind && input.multiBlind?.attempted !== room.multiBlindCubes)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Số khối MBLD không khớp bundle của phòng.",
        });
      const multiBlind =
        isMultiBlind && input.multiBlind
          ? multiBlindResult(input.multiBlind, input.elapsedMs)
          : null;
      const penalty =
        input.penalty === "DNF" || (multiBlind && !multiBlind.valid)
          ? "DNF"
          : input.penalty;
      const earlier = (await listCompetitionResults(room.id)).filter(
        result => result.accountId === ctx.cfopAccount.id
      );
      const flags = competitionIntegrityFlags({
        eventId: room.eventId,
        elapsedMs: input.elapsedMs,
        inspectionMs: input.inspectionMs,
        roundStartedAt: round.startedAt,
        previousElapsedMs: earlier.map(result => result.elapsedMs),
      });
      try {
        await submitCompetitionResult({
          roundId: round.id,
          flags: serializeIntegrityFlags(flags),
          accountId: ctx.cfopAccount.id,
          elapsedMs: input.elapsedMs,
          inspectionMs: input.inspectionMs,
          penalty,
          ...(multiBlind
            ? {
                multiBlindAttempted: multiBlind.attempted,
                multiBlindSolved: multiBlind.solved,
                multiBlindScore: multiBlind.score,
              }
            : {}),
        });
      } catch (error) {
        // Hai máy cùng nộp một lượt: máy sau nhận đúng câu báo trùng thay vì lỗi máy chủ.
        if (!(await findCompetitionResult(round.id, ctx.cfopAccount.id))) throw error;
        throw new TRPCError({ code: "CONFLICT", message: "Bạn đã nộp kết quả cho lượt này." });
      }
      const roundLimit = competitionRoundLimit(room.format, room.eventId);
      if (roundLimit !== null && round.id === activeRound.id && activeRound.sequence >= roundLimit) {
        const [members, results] = await Promise.all([
          listCompetitionMembers(room.id),
          listCompetitionResults(room.id),
        ]);
        const allSubmitted = members
          .filter(member => member.role === "player")
          .every(member =>
            results.some(
              result =>
                result.roundId === activeRound.id &&
                result.accountId === member.accountId
            )
          );
        if (allSubmitted) {
          await finishCompetitionRound(activeRound.id);
          await finishCompetitionRoom(room.id);
          leaderboardCache.invalidate();
          void postCompetitionFinished(room, () => finalRoomStandings(room));
        }
      }
      publishCompetitionEvent(room.id, "result");
      return { success: true } as const;
    }),
  sendMessage: cfopAccountProcedure
    .input(messageInput)
    .mutation(async ({ ctx, input }) => {
      const room = await requireCompetitionRoom(input.code);
      const membership = await requireCompetitionMember(
        room.id,
        ctx.cfopAccount.id
      );
      if (membership.role !== "player")
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Người xem không thể gửi chat trong phòng này.",
        });
      const chatRate = chatLimiter.consume(
        chatRateKey(ctx.cfopAccount.id, room.id),
        { limit: 10, windowMs: 10 * 1000 }
      );
      if (!chatRate.allowed)
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message:
            "Bạn gửi tin nhắn quá nhanh. Vui lòng chờ một chút rồi gửi lại.",
        });
      await createCompetitionMessage({
        roomId: room.id,
        accountId: ctx.cfopAccount.id,
        content: input.content,
      });
      publishCompetitionEvent(room.id, "message");
      return { success: true } as const;
    }),
};
