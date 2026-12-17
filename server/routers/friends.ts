import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { LEADERBOARD_EVENTS, LEADERBOARD_TYPES } from "../../shared/personalBests";
import {
  areFriends,
  dismissRoomInvite,
  findCompetitionMember,
  findSocialAccount,
  isBlockedEitherWay,
  listFriends,
  listRoomInvites,
  roomMemberIds,
  saveRoomInvite,
  type SocialPerson,
} from "../db";
import { cfopAccountProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import { rankPeople } from "../services/personalBests";
import { requireCompetitionRoom } from "./competitionShared";
import { queueNotification } from "../services/notifications";

/** Số bạn mời được trong một lần. */
export const MAX_INVITES_PER_CALL = 20;

const NOT_MEMBER = "Bạn không ở trong phòng này.";
const ROOM_FINISHED = "Phòng đã kết thúc, không mời thêm được.";
const ONLY_FRIENDS = "Chỉ mời được bạn bè chưa ở trong phòng.";
const INVITE_GONE = "Lời mời này không còn nữa.";

const friendsAction = rateLimitMiddleware("social", () => "");

export const friendsRouter = router({
  /** Bảng xếp hạng giữa mình và bạn bè theo kỷ lục single hoặc ao5 của một nội dung. */
  leaderboard: cfopAccountProcedure
    .input(z.object({ eventId: z.enum(LEADERBOARD_EVENTS), type: z.enum(LEADERBOARD_TYPES) }))
    .query(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const [self, friends] = await Promise.all([findSocialAccount(me), listFriends(me)]);
      const people = new Map<number, SocialPerson>(friends.map(person => [person.id, person]));
      if (self) people.set(me, { id: self.id, displayName: self.displayName, avatarUrl: self.avatarUrl, wcaId: self.wcaId, isPrivate: self.isPrivate });
      const rows = await rankPeople(me, people, input.eventId, input.type);
      return { eventId: input.eventId, type: input.type, friendCount: friends.length, rows };
    }),

  /** Mời bạn bè vào phòng thi đấu mình đang ở. Ai không phải bạn, đã chặn nhau hoặc đã vào phòng thì bỏ qua. */
  invite: cfopAccountProcedure
    .input(z.object({ code: z.string().trim().min(4).max(10), accountIds: z.array(z.number().int().positive()).min(1).max(MAX_INVITES_PER_CALL) }))
    .use(friendsAction)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const room = await requireCompetitionRoom(input.code);
      const member = await findCompetitionMember(room.id, me);
      if (!member || member.removedAt) throw new TRPCError({ code: "FORBIDDEN", message: NOT_MEMBER });
      if (room.status === "finished") throw new TRPCError({ code: "BAD_REQUEST", message: ROOM_FINISHED });
      const targets = [...new Set(input.accountIds)].filter(id => id !== me);
      const inRoom = await roomMemberIds(room.id, targets);
      const allowed: number[] = [];
      for (const id of targets) {
        if (inRoom.has(id)) continue;
        if (!(await areFriends(me, id)) || (await isBlockedEitherWay(me, id))) continue;
        allowed.push(id);
      }
      if (allowed.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: ONLY_FRIENDS });
      for (const id of allowed) await saveRoomInvite(room.id, me, id);
      queueNotification({ kind: "room_invite", actorId: me, recipients: allowed, refId: room.id, ref: { roomCode: room.code } });
      return { sent: allowed.length };
    }),

  /** Lời mời vào phòng đang chờ mình. */
  invites: cfopAccountProcedure.query(async ({ ctx }) => {
    const rows = await listRoomInvites(ctx.cfopAccount.id);
    const visible = [];
    for (const row of rows) if (!(await isBlockedEitherWay(ctx.cfopAccount.id, row.from.id))) visible.push(row);
    return visible;
  }),

  dismissInvite: cfopAccountProcedure
    .input(z.object({ inviteId: z.number().int().positive() }))
    .use(friendsAction)
    .mutation(async ({ ctx, input }) => {
      if (!(await dismissRoomInvite(input.inviteId, ctx.cfopAccount.id))) throw new TRPCError({ code: "NOT_FOUND", message: INVITE_GONE });
      return { success: true } as const;
    }),
});
