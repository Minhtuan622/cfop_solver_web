import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  countOpenReports,
  findAccountLock,
  findReport,
  findSocialAccountForAdmin,
  listLockedAccounts,
  listReports,
  lockAccount,
  reportTargetPreviews,
  reportersById,
  resolveReportsFor,
  setContentHidden,
  unlockAccount,
} from "../db";
import { cfopAccountProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import { isCommunityAdminAccount } from "../services/communityAdmin";
import type { ReportTargetType } from "../db/social";

const NOT_ADMIN = "Bạn không có quyền vào trang quản trị.";
const REPORT_MISSING = "Không tìm thấy báo cáo này.";
const CANNOT_HIDE = "Chỉ ẩn được bài viết và bình luận.";
const NOTHING_TO_LOCK = "Không tìm thấy người đứng sau nội dung này.";
const CANNOT_LOCK_ADMIN = "Không thể khoá tài khoản quản trị.";
const ACCOUNT_MISSING = "Không tìm thấy người dùng này.";

/** Chỉ tài khoản có email (chính hoặc đã liên kết) nằm trong CFOP_ADMIN_EMAILS mới gọi được, kiểm lại ở mỗi lần gọi. */
export const adminProcedure = cfopAccountProcedure.use(async ({ ctx, next }) => {
  if (!(await isCommunityAdminAccount(ctx.cfopAccount))) throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN });
  return next();
});

const adminAction = rateLimitMiddleware("social", () => "");
const lockReason = z.string().trim().max(200, "Lý do tối đa 200 ký tự.").default("");

async function lockTarget(accountId: number, adminId: number, reason: string) {
  if (accountId === adminId) throw new TRPCError({ code: "BAD_REQUEST", message: CANNOT_LOCK_ADMIN });
  const account = await findSocialAccountForAdmin(accountId);
  if (!account) throw new TRPCError({ code: "NOT_FOUND", message: ACCOUNT_MISSING });
  if (await isCommunityAdminAccount({ id: accountId, email: account.email })) throw new TRPCError({ code: "BAD_REQUEST", message: CANNOT_LOCK_ADMIN });
  await lockAccount(accountId, reason);
  // Mọi báo cáo khác về chính tài khoản này cũng xong.
  await resolveReportsFor("account", accountId, adminId, "lock");
}

export const adminRouter = router({
  /** Số báo cáo đang chờ, để hiện chấm trên mục Quản trị. */
  openCount: adminProcedure.query(async () => ({ count: await countOpenReports() })),

  reports: adminProcedure
    .input(z.object({ status: z.enum(["open", "resolved"]) }))
    .query(async ({ input }) => {
      const rows = await listReports(input.status);
      const [preview, reporters] = await Promise.all([
        reportTargetPreviews(rows),
        reportersById([...new Set(rows.flatMap(row => row.reporterId === null ? [] : [row.reporterId]))]),
      ]);
      return rows.map(row => ({ ...row, reporter: row.reporterId === null ? null : reporters.get(row.reporterId) ?? null, target: preview(row.targetType, row.targetId) }));
    }),

  /** Xử lý một báo cáo: bỏ qua, ẩn nội dung, hoặc khoá người đứng sau. Báo cáo khác về cùng thứ đó cũng đóng theo. */
  resolve: adminProcedure
    .input(z.object({ reportId: z.number().int().positive(), action: z.enum(["dismiss", "hide", "lock"]), reason: lockReason }))
    .use(adminAction)
    .mutation(async ({ ctx, input }) => {
      const report = await findReport(input.reportId);
      if (!report) throw new TRPCError({ code: "NOT_FOUND", message: REPORT_MISSING });
      const targetType = report.targetType as ReportTargetType;
      const adminId = ctx.cfopAccount.id;
      if (input.action === "hide") {
        if (targetType !== "post" && targetType !== "comment") throw new TRPCError({ code: "BAD_REQUEST", message: CANNOT_HIDE });
        await setContentHidden(targetType, report.targetId, true);
      }
      if (input.action === "lock") {
        const author = (await reportTargetPreviews([report]))(report.targetType, report.targetId).author;
        if (!author) throw new TRPCError({ code: "NOT_FOUND", message: NOTHING_TO_LOCK });
        await lockTarget(author.id, adminId, input.reason);
      }
      await resolveReportsFor(targetType, report.targetId, adminId, input.action);
      return { success: true } as const;
    }),

  /** Hiện lại bài hay bình luận đã ẩn nhầm. */
  unhide: adminProcedure
    .input(z.object({ targetType: z.enum(["post", "comment"]), targetId: z.number().int().positive() }))
    .use(adminAction)
    .mutation(async ({ input }) => {
      await setContentHidden(input.targetType, input.targetId, false);
      return { success: true } as const;
    }),

  lockedAccounts: adminProcedure.query(async () => listLockedAccounts()),

  lockAccount: adminProcedure
    .input(z.object({ accountId: z.number().int().positive(), reason: lockReason }))
    .use(adminAction)
    .mutation(async ({ ctx, input }) => {
      await lockTarget(input.accountId, ctx.cfopAccount.id, input.reason);
      return { success: true } as const;
    }),

  unlockAccount: adminProcedure
    .input(z.object({ accountId: z.number().int().positive() }))
    .use(adminAction)
    .mutation(async ({ input }) => {
      if (!(await findAccountLock(input.accountId))) throw new TRPCError({ code: "NOT_FOUND", message: ACCOUNT_MISSING });
      await unlockAccount(input.accountId);
      return { success: true } as const;
    }),
});
