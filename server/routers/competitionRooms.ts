import { TRPCError } from "@trpc/server";
import { cfopAccountProcedure, publicProcedure } from "../_core/trpc";
import { createCompetitionCode, isFreePlayFormat } from "../services/competition";
import {
  createCompetitionRematch,
  createCompetitionRoom,
  deleteCompetitionRoom,
  deleteStaleCompetitionGuests,
  findCompetitionGuest,
  findCompetitionMember,
  findCompetitionRoomByCode,
  finishCompetitionRoom,
  finishCompetitionRound,
  getCompetitionActiveRound,
  joinCompetitionRoom,
  joinCompetitionRoomAsGuest,
  leaveCompetitionRoom,
  listCompetitionMembers,
  listCompetitionRoomsForAccount,
  setCompetitionRoomAllowGuests,
  setCompetitionRoomHost,
} from "../db";
import { GUEST_KEEP_MS, hashGuestToken, issueGuestToken, readGuestToken } from "../services/roomGuests";
import { NATIVE_CLIENT_HEADER } from "../services/cfopAccountAuth";
import { publishCompetitionEvent } from "../services/competitionEventBus";
import { postCompetitionFinished } from "../services/feedAchievements";
import { createRoomInput, guestJoinInput, roomCodeInput, roomGuestSettingInput } from "./inputs";
import {
  competitionHistory,
  competitionRoomState,
  finalRoomStandings,
  requireCompetitionMember,
  requireCompetitionRoom,
  roomParticipantId,
  participantProcedure,
} from "./competitionShared";
import {
  leaderboardCache,
  roomCreateLimiter,
  MAX_SPECTATORS_PER_ROOM,
  HOUR,
  MINUTE,
  guestAddress,
  guestJoinLimiter,
  guestPreviewLimiter,
  roomCreateRateKey,
} from "./competitionState";

export const roomProcedures = {
  // Người được mời chưa vào phòng cần biết đó là phòng nào và còn vào thi được không.
  preview: publicProcedure
    .input(roomCodeInput)
    .query(async ({ ctx, input }) => {
      // Khách dò mã phòng thì bị chặn theo địa chỉ.
      if (!ctx.cfopAccount && !guestPreviewLimiter.consume(`preview:${guestAddress(ctx.req)}`, { limit: 60, windowMs: 10 * MINUTE }).allowed)
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau." });
      const room = await requireCompetitionRoom(input.code);
      const members = await listCompetitionMembers(room.id);
      const playerCount = members.filter(member => member.role === "player").length;
      const free = isFreePlayFormat(room.format);
      const closed =
        room.status === "finished"
          ? ("finished" as const)
          : !free && room.status !== "waiting"
            ? ("started" as const)
            : playerCount >= room.maxPlayers
              ? ("full" as const)
              : null;
      // Chưa đăng nhập thì không xem được thông tin phòng Thi đấu.
      const hidden = !ctx.cfopAccount && !free;
      return {
        name: hidden ? "" : room.name,
        eventId: room.eventId,
        format: room.format,
        hostName: hidden ? null : members.find(member => member.accountId === room.hostAccountId)?.displayName ?? null,
        playerCount: hidden ? 0 : playerCount,
        closed,
        guestsAllowed: free && room.allowGuests,
      };
    }),
  listMine: cfopAccountProcedure.query(({ ctx }) =>
    listCompetitionRoomsForAccount(ctx.cfopAccount.id)
  ),
  history: cfopAccountProcedure.query(({ ctx }) =>
    competitionHistory(ctx.cfopAccount.id)
  ),
  create: cfopAccountProcedure
    .input(createRoomInput)
    .mutation(async ({ ctx, input }) => {
      const rateResult = roomCreateLimiter.consume(
        roomCreateRateKey(ctx.cfopAccount.id),
        { limit: 5, windowMs: HOUR }
      );
      if (!rateResult.allowed)
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message:
            "Bạn tạo phòng quá nhiều trong một giờ. Vui lòng thử lại sau.",
        });
      void deleteStaleCompetitionGuests(new Date(Date.now() - GUEST_KEEP_MS))?.catch(() => undefined);
      let room = null;
      for (let attempt = 0; attempt < 5 && !room; attempt += 1) {
        const code = createCompetitionCode();
        if (await findCompetitionRoomByCode(code)) continue;
        room = await createCompetitionRoom({
          code,
          name: input.name,
          maxPlayers: input.maxPlayers,
          format: input.format,
          eventId: input.eventId,
          multiBlindCubes:
            input.eventId === "333mbf" ? input.multiBlindCubes : 2,
          hostAccountId: ctx.cfopAccount.id,
        });
      }
      if (!room)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Không thể tạo mã phòng. Hãy thử lại.",
        });
      return { code: room.code };
    }),
  join: cfopAccountProcedure
    .input(roomCodeInput)
    .mutation(async ({ ctx, input }) => {
      const room = await requireCompetitionRoom(input.code);
      if (await findCompetitionMember(room.id, ctx.cfopAccount.id))
        return { code: room.code };
      const outcome = await joinCompetitionRoom(room.id, ctx.cfopAccount.id, "player", MAX_SPECTATORS_PER_ROOM);
      if (outcome === "finished")
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: isFreePlayFormat(room.format)
            ? "Phòng Multiplayer đã kết thúc vì không còn ai trong phòng."
            : "Phòng đã bắt đầu; không thể tham gia lượt này.",
        });
      if (outcome === "started")
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Phòng đã bắt đầu; không thể tham gia lượt này.",
        });
      if (outcome === "full")
        throw new TRPCError({
          code: "CONFLICT",
          message: "Phòng đã đủ người chơi.",
        });
      if (outcome === "joined") {
        publishCompetitionEvent(room.id, "member");
        if (isFreePlayFormat(room.format)) {
          // Vừa đăng nhập từ chỗ khách: bỏ chỗ khách để không đứng tên hai lần.
          const token = readGuestToken(ctx.req);
          const guest = token ? await findCompetitionGuest(room.id, hashGuestToken(token)) : null;
          if (guest) await leaveCompetitionRoom(room.id, -guest.id);
          // Chủ phòng đã đi hết tài khoản (chỉ còn khách): người có tài khoản vào sau làm chủ phòng.
          if (!(await findCompetitionMember(room.id, room.hostAccountId)))
            await setCompetitionRoomHost(room.id, ctx.cfopAccount.id);
        }
      }
      return { code: room.code };
    }),
  guestJoin: publicProcedure
    .input(guestJoinInput)
    .mutation(async ({ ctx, input }) => {
      if (!guestJoinLimiter.consume(`join:${guestAddress(ctx.req)}`, { limit: 10, windowMs: 10 * MINUTE }).allowed)
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau." });
      const room = await requireCompetitionRoom(input.code);
      const token = issueGuestToken(ctx.req, ctx.res);
      const outcome = await joinCompetitionRoomAsGuest(room.id, hashGuestToken(token), input.nickname);
      if (outcome === "account")
        throw new TRPCError({ code: "UNAUTHORIZED", message: "CFOP_ACCOUNT_REQUIRED" });
      if (outcome === "finished")
        throw new TRPCError({ code: "BAD_REQUEST", message: "Phòng Multiplayer đã kết thúc vì không còn ai trong phòng." });
      if (outcome === "closed")
        throw new TRPCError({ code: "FORBIDDEN", message: "Phòng này không nhận khách. Hãy đăng nhập để vào." });
      if (outcome === "removed")
        throw new TRPCError({ code: "FORBIDDEN", message: "Chủ phòng đã mời bạn ra khỏi phòng." });
      if (outcome === "full")
        throw new TRPCError({ code: "CONFLICT", message: "Phòng đã đủ người chơi." });
      if (outcome === "name_taken")
        throw new TRPCError({ code: "CONFLICT", message: "Biệt danh này đã có người trong phòng dùng." });
      if (outcome === "joined") publishCompetitionEvent(room.id, "member");
      // Web đã có cookie; chỉ app native cần mã để gửi lại qua header.
      const native = ctx.req.headers[NATIVE_CLIENT_HEADER] === "native";
      return { code: room.code, guestToken: native ? token : null };
    }),
  setAllowGuests: cfopAccountProcedure
    .input(roomGuestSettingInput)
    .mutation(async ({ ctx, input }) => {
      const room = await requireCompetitionRoom(input.code);
      if (room.hostAccountId !== ctx.cfopAccount.id || !isFreePlayFormat(room.format))
        throw new TRPCError({ code: "FORBIDDEN", message: "Chỉ chủ phòng Multiplayer được đổi quyền vào của khách." });
      await setCompetitionRoomAllowGuests(room.id, input.allowGuests);
      publishCompetitionEvent(room.id, "room");
      return { success: true } as const;
    }),
  spectate: cfopAccountProcedure
    .input(roomCodeInput)
    .mutation(async ({ ctx, input }) => {
      const room = await requireCompetitionRoom(input.code);
      if (!(await findCompetitionMember(room.id, ctx.cfopAccount.id))) {
        const outcome = await joinCompetitionRoom(room.id, ctx.cfopAccount.id, "spectator", MAX_SPECTATORS_PER_ROOM);
        if (outcome === "full")
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Phòng đã đủ khán giả.",
          });
        if (outcome === "joined") publishCompetitionEvent(room.id, "member");
      }
      return { code: room.code };
    }),
  state: participantProcedure
    .input(roomCodeInput)
    .query(async ({ ctx, input }) => {
      const participantId = ctx.cfopAccount?.id ?? (await roomParticipantId(ctx, await requireCompetitionRoom(input.code)));
      return competitionRoomState(input.code, participantId);
    }),
  leave: participantProcedure
    .input(roomCodeInput)
    .mutation(async ({ ctx, input }) => {
      const room = await requireCompetitionRoom(input.code);
      const free = isFreePlayFormat(room.format);
      const participantId = await roomParticipantId(ctx, room);
      if (room.hostAccountId === participantId && !free)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Chủ phòng không thể rời phòng. Hãy tạo phòng mới nếu cần.",
        });
      await requireCompetitionMember(room.id, participantId);
      await leaveCompetitionRoom(room.id, participantId);
      if (free && room.status !== "finished") {
        const remaining = await listCompetitionMembers(room.id);
        const players = remaining.filter(member => member.role === "player");
        if (!players.length) {
          // Không còn ai chơi trong phòng: Multiplayer kết thúc.
          const open = await getCompetitionActiveRound(room.id);
          if (open) await finishCompetitionRound(open.id);
          await finishCompetitionRoom(room.id);
          publishCompetitionEvent(room.id, "room");
        } else if (room.hostAccountId === participantId) {
          // Khách không làm chủ phòng; chỉ còn khách thì phòng vẫn chơi tiếp cho tới khi hết người.
          const next = players.filter(player => player.accountId > 0).sort((left, right) => right.lastSeen.getTime() - left.lastSeen.getTime())[0];
          if (next) await setCompetitionRoomHost(room.id, next.accountId);
        }
      }
      publishCompetitionEvent(room.id, "member");
      return { success: true } as const;
    }),
  delete: cfopAccountProcedure
    .input(roomCodeInput)
    .mutation(async ({ ctx, input }) => {
      const room = await requireCompetitionRoom(input.code);
      if (room.hostAccountId !== ctx.cfopAccount.id)
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Chỉ chủ phòng được xóa phòng.",
        });
      if (room.status === "active")
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Không thể xóa khi phòng đang thi. Hãy hoàn tất thể thức trước.",
        });
      await deleteCompetitionRoom(room.id);
      publishCompetitionEvent(room.id, "room");
      return { success: true } as const;
    }),
  finish: cfopAccountProcedure
    .input(roomCodeInput)
    .mutation(async ({ ctx, input }) => {
      const room = await requireCompetitionRoom(input.code);
      if (room.hostAccountId !== ctx.cfopAccount.id)
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Chỉ chủ phòng được hoàn tất thể thức.",
        });
      if (isFreePlayFormat(room.format))
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Phòng Multiplayer chỉ kết thúc khi không còn ai trong phòng.",
        });
      const activeRound = await getCompetitionActiveRound(room.id);
      if (activeRound) await finishCompetitionRound(activeRound.id);
      await finishCompetitionRoom(room.id);
      publishCompetitionEvent(room.id, "room");
      leaderboardCache.invalidate();
      void postCompetitionFinished(room, () => finalRoomStandings(room));
      return { success: true } as const;
    }),
  rematch: cfopAccountProcedure
    .input(roomCodeInput)
    .mutation(async ({ ctx, input }) => {
      const source = await requireCompetitionRoom(input.code);
      if (source.hostAccountId !== ctx.cfopAccount.id)
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Chỉ chủ phòng được tạo Đấu lại.",
        });
      if (source.status !== "finished")
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Chỉ có thể Đấu lại sau khi phòng kết thúc.",
        });
      let room = null;
      for (let attempt = 0; attempt < 5 && !room; attempt += 1) {
        const code = createCompetitionCode();
        if (await findCompetitionRoomByCode(code)) continue;
        room = await createCompetitionRematch(source.id, code);
      }
      publishCompetitionEvent(source.id, "room");
      if (!room)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Không thể tạo phòng Đấu lại. Hãy thử lại.",
        });
      return { code: room.code };
    }),
};
