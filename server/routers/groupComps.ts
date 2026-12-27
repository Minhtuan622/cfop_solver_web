import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  COMPS_PER_GROUP,
  COMP_ATTEMPT_MAX_MS,
  COMP_COMPETITORS_MAX,
  COMP_COMPETITOR_NAME_MAX,
  COMP_EVENT_IDS,
  COMP_FORMATS,
  COMP_NAMES_PER_CALL,
  COMP_NAME_MAX,
  COMP_NAME_MIN,
  COMP_PENALTIES,
  attemptCount,
  type CompEventId,
} from "../../shared/groupComp";
import { canManageGroup } from "../../shared/groups";
import {
  addCompCompetitors,
  countGroupComps,
  deleteCompCompetitor,
  deleteGroupComp,
  findCompCompetitor,
  findGroupComp,
  groupRole,
  insertGroupComp,
  listCompCompetitors,
  listCompResults,
  listGroupComps,
  renameCompCompetitor,
  saveCompResult,
  updateGroupComp,
} from "../db";
import { cfopAccountProcedure, publicProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import { requireReadable } from "./groups";
import { wholeMs } from "./inputs";

const COMP_GONE = "Giải này không còn nữa.";
const COMPETITOR_GONE = "Người thi này không còn trong giải.";
const COMP_NOT_A_MANAGER = "Chỉ chủ nhóm và quản trị viên làm được việc này.";
const COMP_LIMIT = "Nhóm đã có 50 giải, hãy xoá bớt giải cũ rồi tạo thêm.";
const COMPETITOR_LIMIT = "Một giải tối đa 100 người thi.";
const RESULT_CONFLICT = "Người khác vừa nhập giờ khác vào ô bạn đang sửa. Hãy xem lại rồi lưu lần nữa.";
const CLIENT_OUTDATED = "Trang đang mở đã cũ, hãy tải lại rồi nhập lại.";
const COMPETITOR_TAKEN = "Trong giải đã có người tên này.";
const EVENT_NOT_IN_COMP = "Giải này không thi nội dung đó.";

const action = rateLimitMiddleware("social", () => "");
const id = z.number().int().positive();
const competitorName = z.string().trim().min(1).max(COMP_COMPETITOR_NAME_MAX);
const compFields = z.object({
  name: z.string().trim().min(COMP_NAME_MIN).max(COMP_NAME_MAX),
  heldOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  events: z.array(z.object({ eventId: z.enum(COMP_EVENT_IDS as [CompEventId, ...CompEventId[]]), format: z.enum(COMP_FORMATS) }))
    .min(1)
    .max(COMP_EVENT_IDS.length)
    .refine(events => new Set(events.map(event => event.eventId)).size === events.length),
});
const attempt = z.object({ ms: wholeMs(0, COMP_ATTEMPT_MAX_MS), penalty: z.enum(COMP_PENALTIES) })
  .refine(value => value.penalty === "DNF" || value.penalty === "DNS" || value.ms >= 10);

async function requireManager(groupId: number, accountId: number) {
  if (!canManageGroup(await groupRole(groupId, accountId))) throw new TRPCError({ code: "FORBIDDEN", message: COMP_NOT_A_MANAGER });
}

async function requireComp(compId: number) {
  const comp = await findGroupComp(compId);
  if (!comp) throw new TRPCError({ code: "NOT_FOUND", message: COMP_GONE });
  return comp;
}

async function requireManagedComp(compId: number, accountId: number) {
  const comp = await requireComp(compId);
  await requireManager(comp.groupId, accountId);
  return comp;
}

async function requireManagedCompetitor(competitorId: number, accountId: number) {
  const competitor = await findCompCompetitor(competitorId);
  if (!competitor) throw new TRPCError({ code: "NOT_FOUND", message: COMPETITOR_GONE });
  return { competitor, comp: await requireManagedComp(competitor.compId, accountId) };
}

const sameName = (name: string) => name.toLocaleLowerCase("vi");

/** Giải CLB offline của nhóm. Ai đọc được nhóm thì xem được; chủ nhóm và quản trị viên tạo giải và nhập giờ. */
export const groupCompsRouter = router({
  list: publicProcedure.input(z.object({ groupId: id })).query(async ({ ctx, input }) => {
    const { role } = await requireReadable(input.groupId, ctx.cfopAccount?.id ?? null);
    return { canManage: canManageGroup(role), comps: await listGroupComps(input.groupId) };
  }),

  get: publicProcedure.input(z.object({ compId: id })).query(async ({ ctx, input }) => {
    const comp = await requireComp(input.compId);
    const { group, role } = await requireReadable(comp.groupId, ctx.cfopAccount?.id ?? null);
    const [competitors, results] = await Promise.all([listCompCompetitors(comp.id), listCompResults(comp.id)]);
    return { ...comp, groupName: group.name, groupJoinPolicy: group.joinPolicy, canManage: canManageGroup(role), competitors, results };
  }),

  create: cfopAccountProcedure.input(compFields.extend({ groupId: id })).use(action).mutation(async ({ ctx, input }) => {
    await requireManager(input.groupId, ctx.cfopAccount.id);
    if ((await countGroupComps(input.groupId)) >= COMPS_PER_GROUP) throw new TRPCError({ code: "BAD_REQUEST", message: COMP_LIMIT });
    return { id: await insertGroupComp(input) };
  }),

  update: cfopAccountProcedure.input(compFields.extend({ compId: id })).use(action).mutation(async ({ ctx, input }) => {
    await requireManagedComp(input.compId, ctx.cfopAccount.id);
    await updateGroupComp(input.compId, { name: input.name, heldOn: input.heldOn, events: input.events });
    return { success: true } as const;
  }),

  remove: cfopAccountProcedure.input(z.object({ compId: id })).use(action).mutation(async ({ ctx, input }) => {
    await requireManagedComp(input.compId, ctx.cfopAccount.id);
    await deleteGroupComp(input.compId);
    return { success: true } as const;
  }),

  /** Thêm người thi theo tên; tên đã có trong giải thì bỏ qua. */
  addCompetitors: cfopAccountProcedure
    .input(z.object({ compId: id, names: z.array(competitorName).min(1).max(COMP_NAMES_PER_CALL) }))
    .use(action)
    .mutation(async ({ ctx, input }) => {
      await requireManagedComp(input.compId, ctx.cfopAccount.id);
      const added = await addCompCompetitors(input.compId, input.names, COMP_COMPETITORS_MAX);
      if (added === null) throw new TRPCError({ code: "BAD_REQUEST", message: COMPETITOR_LIMIT });
      return { added };
    }),

  renameCompetitor: cfopAccountProcedure.input(z.object({ competitorId: id, name: competitorName })).use(action)
    .mutation(async ({ ctx, input }) => {
      const { competitor, comp } = await requireManagedCompetitor(input.competitorId, ctx.cfopAccount.id);
      const others = (await listCompCompetitors(comp.id)).filter(row => row.id !== competitor.id);
      if (others.some(row => sameName(row.name) === sameName(input.name))) throw new TRPCError({ code: "CONFLICT", message: COMPETITOR_TAKEN });
      await renameCompCompetitor(competitor.id, input.name);
      return { success: true } as const;
    }),

  removeCompetitor: cfopAccountProcedure.input(z.object({ competitorId: id })).use(action).mutation(async ({ ctx, input }) => {
    await requireManagedCompetitor(input.competitorId, ctx.cfopAccount.id);
    await deleteCompCompetitor(input.competitorId);
    return { success: true } as const;
  }),

  // `base` là giờ lúc bắt đầu nhập; `format` là thể thức lúc mở hộp thoại.
  // Chỉ suy ra Ao5 cho bản web cũ gửi đủ 5 ô; ba ô không phân biệt được Mo3 với Bo3.
  // Nhập giờ tại chỗ bấm liên tục nên chỉ dùng giới hạn ghi chung, không giới hạn thêm.
  saveResult: cfopAccountProcedure
    .input(z.object({ competitorId: id, eventId: z.string().max(8), format: z.enum(COMP_FORMATS).optional(), attempts: z.array(attempt.nullable()).min(1).max(5), base: z.array(attempt.nullable()).max(5).optional() }))
    .mutation(async ({ ctx, input }) => {
      const { competitor, comp } = await requireManagedCompetitor(input.competitorId, ctx.cfopAccount.id);
      if (!input.base) throw new TRPCError({ code: "BAD_REQUEST", message: CLIENT_OUTDATED });
      const event = comp.events.find(item => item.eventId === input.eventId);
      if (!event) throw new TRPCError({ code: "BAD_REQUEST", message: EVENT_NOT_IN_COMP });
      const format = input.format ?? (input.attempts.length === 5 && input.base.length === 5 ? "ao5" : null);
      if (format !== event.format || input.attempts.length !== attemptCount(event.format) || input.base.length !== attemptCount(event.format))
        throw new TRPCError({ code: "BAD_REQUEST", message: CLIENT_OUTDATED });
      const slots = (list: typeof input.attempts) => Array.from({ length: attemptCount(event.format) }, (_, index) => {
        const value = list[index] ?? null;
        return value && (value.penalty === "DNF" || value.penalty === "DNS") ? { ms: 0, penalty: value.penalty } : value;
      });
      const saved = await saveCompResult({
        compId: comp.id,
        competitorId: competitor.id,
        eventId: event.eventId,
        format,
        attempts: slots(input.attempts),
        base: slots(input.base),
      });
      if (saved === "stale") throw new TRPCError({ code: "BAD_REQUEST", message: CLIENT_OUTDATED });
      if (!saved) throw new TRPCError({ code: "CONFLICT", message: RESULT_CONFLICT });
      return { success: true } as const;
    }),
});
