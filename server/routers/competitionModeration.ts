import { TRPCError } from "@trpc/server";
import { cfopAccountProcedure } from "../_core/trpc";
import {
  createCompetitionMessage,
  createCompetitionModerationLog,
  markCompetitionMemberRemoved,
  updateCompetitionMemberRole,
} from "../db";
import { publishCompetitionEvent } from "../services/competitionEventBus";
import { memberTargetInput, participantTargetInput, removeSpectatorInput } from "./inputs";
import { isFreePlayFormat } from "../services/competition";
import { requireCompetitionMember, requireCompetitionRoom } from "./competitionShared";

export const moderationProcedures = {
  grantModerator: cfopAccountProcedure
    .input(memberTargetInput)
    .mutation(async ({ ctx, input }) => {
      const room = await requireCompetitionRoom(input.code);
      if (room.hostAccountId !== ctx.cfopAccount.id)
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Chỉ chủ phòng được cấp quyền moderator.",
        });
      const target = await requireCompetitionMember(room.id, input.accountId);
      if (target.role !== "spectator")
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Chỉ spectator có thể được nâng lên moderator.",
        });
      await updateCompetitionMemberRole(room.id, input.accountId, "moderator");
      publishCompetitionEvent(room.id, "member");
      return { success: true } as const;
    }),
  revokeModerator: cfopAccountProcedure
    .input(memberTargetInput)
    .mutation(async ({ ctx, input }) => {
      const room = await requireCompetitionRoom(input.code);
      if (room.hostAccountId !== ctx.cfopAccount.id)
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Chỉ chủ phòng được gỡ quyền moderator.",
        });
      const target = await requireCompetitionMember(room.id, input.accountId);
      if (target.role !== "moderator")
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Thành viên này không phải moderator.",
        });
      await updateCompetitionMemberRole(room.id, input.accountId, "spectator");
      publishCompetitionEvent(room.id, "member");
      return { success: true } as const;
    }),
  /** Phòng Multiplayer: chủ phòng mời một người chơi (tài khoản hoặc khách) ra; họ không vào lại được. */
  removePlayer: cfopAccountProcedure
    .input(participantTargetInput)
    .mutation(async ({ ctx, input }) => {
      const room = await requireCompetitionRoom(input.code);
      if (room.hostAccountId !== ctx.cfopAccount.id || !isFreePlayFormat(room.format) || input.accountId === room.hostAccountId)
        throw new TRPCError({ code: "FORBIDDEN", message: "Chỉ chủ phòng Multiplayer được mời người chơi ra." });
      await requireCompetitionMember(room.id, input.accountId);
      await markCompetitionMemberRemoved(room.id, input.accountId);
      await createCompetitionMessage({
        roomId: room.id,
        accountId: ctx.cfopAccount.id,
        content: "[system] Chủ phòng đã mời một người chơi ra khỏi phòng.",
      });
      publishCompetitionEvent(room.id, "member");
      return { success: true } as const;
    }),
  removeSpectator: cfopAccountProcedure
    .input(removeSpectatorInput)
    .mutation(async ({ ctx, input }) => {
      const room = await requireCompetitionRoom(input.code);
      const actor = await requireCompetitionMember(room.id, ctx.cfopAccount.id);
      if (
        room.hostAccountId !== ctx.cfopAccount.id &&
        actor.role !== "moderator"
      )
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Chỉ chủ phòng hoặc moderator được quản lý khán giả.",
        });
      const target = await requireCompetitionMember(room.id, input.accountId);
      if (target.role !== "spectator")
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Chỉ có thể loại spectator.",
        });
      await createCompetitionModerationLog({
        roomId: room.id,
        actorAccountId: ctx.cfopAccount.id,
        targetAccountId: input.accountId,
        reason: input.reason,
      });
      await createCompetitionMessage({
        roomId: room.id,
        accountId: ctx.cfopAccount.id,
        content: "[system] Moderator đã loại một người xem khỏi phòng.",
      });
      await markCompetitionMemberRemoved(room.id, input.accountId);
      publishCompetitionEvent(room.id, "member");
      return { success: true } as const;
    }),
};
