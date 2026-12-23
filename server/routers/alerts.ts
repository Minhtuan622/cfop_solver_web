import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { alertMatches, parseAlertPayload, sanitizeAlertPrefs, type AlertEvent } from "../../shared/wcaAlerts";
import { publicProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import { TtlCache } from "../infrastructure/cache";
import { deleteAlertSubscription, findAlertSubscription, listAlertEvents, updateAlertSubscription, upsertAlertSubscription } from "../db";
import { nativeEndpoint, nativePushStatus, parseNativeEndpoint } from "../services/nativePush";
import { isAllowedPushEndpoint, readVapidConfig } from "../services/pushReminders";

export const FEED_SCAN_LIMIT = 600;
export const FEED_MAX_ITEMS = 50;

const endpointInput = z
  .string()
  .max(512)
  .refine(value => Boolean(parseNativeEndpoint(value)) || isAllowedPushEndpoint(value));
const prefsInput = z.unknown().transform(sanitizeAlertPrefs);
const timezoneInput = z.number().int().min(-840).max(840);
const localeInput = z.enum(["vi", "en"]).default("vi");

/** Trang nào cũng hỏi chuông, nên danh sách sự kiện đọc từ database tối đa mỗi 30 giây một lần cho mọi người. */
const eventCache = new TtlCache<Awaited<ReturnType<typeof listAlertEvents>>>({ ttlMs: 30_000, maxEntries: 1 });

const limited = publicProcedure.use(rateLimitMiddleware("alerts", () => ""));

export const alertsRouter = router({
  /** Bảng tin cho chuông: lọc theo cài đặt người dùng gửi lên (không cần tài khoản). */
  feed: limited.input(z.object({ prefs: prefsInput.optional() })).query(async ({ input }): Promise<AlertEvent[]> => {
    const prefs = sanitizeAlertPrefs(input.prefs);
    const rows = await eventCache.getOrSet("recent", () => listAlertEvents({ limit: FEED_SCAN_LIMIT }));
    const items: AlertEvent[] = [];
    for (const row of rows) {
      const payload = parseAlertPayload(row.payload);
      if (payload && alertMatches(payload, prefs)) items.push({ id: row.id, createdAt: row.createdAt, payload });
      if (items.length >= FEED_MAX_ITEMS) break;
    }
    return items;
  }),
  status: limited.input(z.object({ endpoint: endpointInput })).query(async ({ input }) => {
    const row = await findAlertSubscription(input.endpoint);
    return { subscribed: Boolean(row), prefs: row ? sanitizeAlertPrefs(safeParse(row.prefs)) : null };
  }),
  subscribe: limited
    .input(
      z.object({
        endpoint: z.string().max(512).refine(isAllowedPushEndpoint),
        p256dh: z.string().min(16).max(160),
        auth: z.string().min(8).max(64),
        tzOffsetMinutes: timezoneInput,
        locale: localeInput,
        prefs: prefsInput,
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!readVapidConfig()) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Thông báo WCA chưa được bật trên máy chủ." });
      await upsertAlertSubscription({ ...input, prefs: JSON.stringify(input.prefs), accountId: ctx.cfopAccount?.id ?? null });
      return { subscribed: true } as const;
    }),
  subscribeNative: limited
    .input(
      z.object({
        platform: z.enum(["android", "ios"]),
        token: z.string().min(20).max(400).regex(/^[A-Za-z0-9:_.\-]+$/),
        tzOffsetMinutes: timezoneInput,
        locale: localeInput,
        prefs: prefsInput,
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!nativePushStatus()[input.platform]) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Thông báo WCA chưa được bật trên máy chủ." });
      const endpoint = nativeEndpoint(input.platform, input.token);
      await upsertAlertSubscription({
        endpoint,
        p256dh: "native",
        auth: input.platform,
        tzOffsetMinutes: input.tzOffsetMinutes,
        locale: input.locale,
        prefs: JSON.stringify(input.prefs),
        accountId: ctx.cfopAccount?.id ?? null,
      });
      return { endpoint } as const;
    }),
  updatePrefs: limited
    .input(z.object({ endpoint: endpointInput, prefs: prefsInput, tzOffsetMinutes: timezoneInput, locale: localeInput }))
    .mutation(async ({ ctx, input }) => {
      const known = await findAlertSubscription(input.endpoint);
      if (!known) return { subscribed: false } as const;
      // Gắn thiết bị với tài khoản đang đăng nhập (hoặc gỡ ra khi đã đăng xuất) để thông báo cộng đồng đến đúng người.
      await updateAlertSubscription(input.endpoint, { prefs: JSON.stringify(input.prefs), tzOffsetMinutes: input.tzOffsetMinutes, locale: input.locale, accountId: ctx.cfopAccount?.id ?? null });
      return { subscribed: true } as const;
    }),
  unsubscribe: limited.input(z.object({ endpoint: endpointInput })).mutation(async ({ input }) => {
    await deleteAlertSubscription(input.endpoint);
    return { subscribed: false } as const;
  }),
});

function safeParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
