import { z } from "zod";
import { NOTIFICATION_TOGGLES } from "../../shared/notifications";
import {
  countUnreadNotifications,
  getNotificationSettings,
  listNotifications,
  markNotificationsRead,
  saveNotificationSettings,
} from "../db";
import { cfopAccountProcedure, rateLimitMiddleware, router } from "../_core/trpc";

const notificationAction = rateLimitMiddleware("social", () => "");

/** Thông báo cộng đồng của tài khoản đang đăng nhập, hiện trong chuông cùng thông báo WCA. */
export const notificationsRouter = router({
  list: cfopAccountProcedure.query(async ({ ctx }) => listNotifications(ctx.cfopAccount.id)),

  unreadCount: cfopAccountProcedure.query(async ({ ctx }) => countUnreadNotifications(ctx.cfopAccount.id)),

  /** Không có ids là đọc hết (khi đóng chuông); có ids là những dòng vừa bấm vào. */
  markRead: cfopAccountProcedure
    .input(z.object({ ids: z.array(z.number().int().positive()).max(100).optional() }))
    .use(notificationAction)
    .mutation(async ({ ctx, input }) => {
      await markNotificationsRead(ctx.cfopAccount.id, input.ids ? { ids: input.ids } : {});
      return { success: true } as const;
    }),

  settings: cfopAccountProcedure.query(async ({ ctx }) => ({ disabled: await getNotificationSettings(ctx.cfopAccount.id) })),

  updateSettings: cfopAccountProcedure
    .input(z.object({ disabled: z.array(z.enum(NOTIFICATION_TOGGLES)).max(NOTIFICATION_TOGGLES.length) }))
    .use(notificationAction)
    .mutation(async ({ ctx, input }) => {
      await saveNotificationSettings(ctx.cfopAccount.id, input.disabled);
      return { disabled: await getNotificationSettings(ctx.cfopAccount.id) };
    }),
});
