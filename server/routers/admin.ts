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
  purgeRecalledMessage,
  reportTargetPreviews,
  readBackupState,
  reportersById,
  resolveReportsFor,
  saveBackupPublicKey,
  unlockAccount,
} from "../db";
import { listSiteFeatureRows } from "../db/siteFeatures";
import { SITE_FEATURES } from "../../shared/siteFeatures";
import { listAdminHolders } from "../services/adminAccess";
import { setSiteFeature } from "../services/siteFeatures";
import { cfopAccountProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import { isCommunityAdminAccount } from "../services/communityAdmin";
import type { ReportTargetType } from "../db/social";
import { isHideableTarget, notifyReporters, setHidden } from "../services/moderation";
import { parseBackupPublicKey } from "../services/backup/format";
import { activeBackupKey, backupMailConfig, MANUAL_GAP_MS, runBackup } from "../services/backup/job";

const NOT_ADMIN = "Bạn không có quyền vào trang quản trị.";
const REPORT_MISSING = "Không tìm thấy báo cáo này.";
const CANNOT_HIDE = "Chỉ ẩn được bài viết, bình luận và tin nhắn.";
const NOTHING_TO_LOCK = "Không tìm thấy người đứng sau nội dung này.";
const CANNOT_LOCK_ADMIN = "Không thể khoá tài khoản quản trị.";
const ACCOUNT_MISSING = "Không tìm thấy người dùng này.";
const BACKUP_KEY_INVALID = "Khoá sao lưu không hợp lệ.";
const BACKUP_OFF = "Máy chủ chưa gửi được email nên chưa sao lưu được.";
const BACKUP_BUSY = "Vừa có một lượt sao lưu, đợi một phút rồi thử lại.";
const BACKUP_FAILED = "Chưa gửi được bản sao lưu, bạn thử lại sau nhé.";

/** Chỉ tài khoản có email (chính hoặc đã liên kết) nằm trong CFOP_ADMIN_EMAILS mới gọi được, kiểm lại ở mỗi lần gọi. */
export const adminProcedure = cfopAccountProcedure.use(async ({ ctx, next }) => {
  if (!(await isCommunityAdminAccount(ctx.cfopAccount))) throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN });
  return next();
});

/**
 * Quyền cao nhất. Web hiện chỉ có một cấp quản trị (CFOP_ADMIN_EMAILS) nên trùng với adminProcedure;
 * sau này thêm cấp thấp hơn thì những việc dùng ownerProcedure vẫn chỉ dành cho cấp này.
 */
export const ownerProcedure = adminProcedure;

const adminAction = rateLimitMiddleware("social", () => "");
const lockReason = z.string().trim().max(200, "Lý do tối đa 200 ký tự.").default("");

async function lockTarget(accountId: number, adminId: number, reason: string) {
  if (accountId === adminId) throw new TRPCError({ code: "BAD_REQUEST", message: CANNOT_LOCK_ADMIN });
  const account = await findSocialAccountForAdmin(accountId);
  if (!account) throw new TRPCError({ code: "NOT_FOUND", message: ACCOUNT_MISSING });
  if (await isCommunityAdminAccount({ id: accountId, email: account.email })) throw new TRPCError({ code: "BAD_REQUEST", message: CANNOT_LOCK_ADMIN });
  await lockAccount(accountId, reason);
  // Mọi báo cáo khác về chính tài khoản này cũng xong, người báo cáo được báo lại.
  const closed = await resolveReportsFor("account", accountId, adminId, "lock");
  notifyReporters(closed, adminId, { targetType: "account", resolution: "lock", snippet: account.displayName });
}

export const adminRouter = router({
  /** Quyền của người đang xem và những ai đang giữ quyền đó. */
  permissions: adminProcedure.query(async ({ ctx }) => {
    const holders = await listAdminHolders();
    const mine = holders.flatMap(holder => {
      const account = holder.accounts.find(item => item.id === ctx.cfopAccount.id);
      return account ? [{ email: holder.email, via: account.via }] : [];
    });
    return { accountId: ctx.cfopAccount.id, email: ctx.cfopAccount.email, mine, holders };
  }),

  /** Công tắc tính năng của web. */
  features: ownerProcedure.query(async () => {
    const rows = await listSiteFeatureRows();
    return SITE_FEATURES.map(feature => {
      const row = rows.find(item => item.feature === feature);
      return { feature, enabled: row?.enabled ?? true, updatedAt: row?.updatedAt ?? null };
    });
  }),

  setFeature: ownerProcedure
    .input(z.object({ feature: z.enum(SITE_FEATURES), enabled: z.boolean() }))
    .use(adminAction)
    .mutation(async ({ ctx, input }) => {
      await setSiteFeature(input.feature, input.enabled, ctx.cfopAccount.id);
      return { success: true } as const;
    }),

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
      const preview = (await reportTargetPreviews([report]))(report.targetType, report.targetId);
      if (input.action === "hide") {
        if (!isHideableTarget(targetType)) throw new TRPCError({ code: "BAD_REQUEST", message: CANNOT_HIDE });
        await setHidden(targetType, report.targetId, true);
      }
      if (input.action === "lock") {
        if (!preview.author) throw new TRPCError({ code: "NOT_FOUND", message: NOTHING_TO_LOCK });
        await lockTarget(preview.author.id, adminId, input.reason);
      }
      const closed = await resolveReportsFor(targetType, report.targetId, adminId, input.action);
      // Nội dung tự ẩn vì nhiều người báo cáo mà quản trị viên thấy không vi phạm thì hiện lại.
      if (input.action === "dismiss" && isHideableTarget(targetType) && closed.some(row => row.autoHidden)) {
        await setHidden(targetType, report.targetId, false);
      }
      // Tin người gửi đã thu hồi chỉ được giữ lại để xét báo cáo; không vi phạm thì xoá hẳn như người gửi muốn.
      if (input.action === "dismiss" && targetType === "message" && preview.recalledAt) await purgeRecalledMessage(report.targetId);
      const snippet = preview.recalledAt ? "" : preview.text || preview.author?.displayName || "";
      notifyReporters(closed, adminId, { targetType, resolution: input.action, snippet });
      return { success: true } as const;
    }),

  /** Hiện lại bài, bình luận hay tin nhắn đã ẩn nhầm. */
  unhide: adminProcedure
    .input(z.object({ targetType: z.enum(["post", "comment", "message", "algorithm", "roomMessage", "dailyComment"]), targetId: z.number().int().positive() }))
    .use(adminAction)
    .mutation(async ({ input }) => {
      await setHidden(input.targetType, input.targetId, false);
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

  /** Sao lưu cơ sở dữ liệu: tình trạng để hiện ở trang Quản trị. */
  backupStatus: adminProcedure.query(async () => {
    const [state, config] = [await readBackupState(), backupMailConfig()];
    return {
      mailReady: config !== null,
      recipients: config?.to ?? [],
      hasKey: activeBackupKey(state) !== null,
      keyCreatedAt: state?.keyCreatedAt ?? null,
      lastSuccessAt: state?.lastSuccessAt ?? null,
      lastSizeBytes: state?.lastSizeBytes ?? null,
      lastError: state?.lastError ?? null,
    };
  }),

  /** Lưu khóa công khai vừa tạo trên máy quản trị viên rồi gửi ngay bản đầu tiên. */
  setBackupKey: adminProcedure
    .input(z.object({ publicKey: z.string().max(2000) }))
    .use(adminAction)
    .mutation(async ({ input }) => {
      try {
        parseBackupPublicKey(input.publicKey);
      } catch {
        throw new TRPCError({ code: "BAD_REQUEST", message: BACKUP_KEY_INVALID });
      }
      await saveBackupPublicKey(input.publicKey, Date.now());
      // Không bắt trang chờ: lỗi gửi được ghi vào tình trạng sao lưu.
      void runBackup(MANUAL_GAP_MS).catch(() => undefined);
      return { success: true } as const;
    }),

  runBackup: adminProcedure.use(adminAction).mutation(async () => {
    const result = await runBackup(MANUAL_GAP_MS).catch(() => {
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: BACKUP_FAILED });
    });
    if (result === "off") throw new TRPCError({ code: "PRECONDITION_FAILED", message: BACKUP_OFF });
    if (result === "busy") throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: BACKUP_BUSY });
    return { success: true } as const;
  }),
});
