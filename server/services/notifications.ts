import { sendNotification, setVapidDetails } from "web-push";
import {
  notificationGroupKey,
  notificationHref,
  notificationPushText,
  notificationSnippet,
  toggleOf,
  type NotificationItem,
  type NotificationKind,
} from "../../shared/notifications";
import { isAlertQuietHour, sanitizeAlertPrefs } from "../../shared/wcaAlerts";
import {
  blockedAmong,
  deleteCommunityAlertSubscriptionIfCurrent,
  disabledTogglesFor,
  existingNotifications,
  findSocialAccount,
  groupEventNotificationRecipients,
  isCurrentAlertSubscriptionBinding,
  listAccountAlertSubscriptions,
  upsertNotifications,
} from "../db";
import { hasChatListener, publishChatEvent } from "./chatEventBus";
import { nativePushStatus, sendNative } from "./nativePush";
import { readVapidConfig } from "./pushReminders";

export type NotifyEvent = {
  kind: NotificationKind;
  actorId: number;
  recipients: readonly number[];
  /** Bài, nhóm, phòng hay cuộc trò chuyện được nhắc tới. */
  refId?: number | null;
  /** Nội dung bình luận hay tin nhắn, rút gọn trước khi lưu. */
  snippet?: string;
  /** Chỉ để dựng chữ cho thông báo đẩy. */
  ref?: Partial<NotificationItem["ref"]>;
};

export type PushDevice = { id: number; endpoint: string; p256dh: string; auth: string; locale: "vi" | "en"; tzOffsetMinutes: number; prefs: string };
export type PushMessage = { title: string; body: string; url: string; tag: string };
export type DevicePushSender = (device: PushDevice, message: PushMessage) => Promise<void>;

/**
 * Ghi thông báo cho những người nhận còn bật loại này và không chặn nhau, rồi đẩy ra máy cho người
 * trước đó chưa có thông báo chưa đọc cùng loại (nhiều lượt thích liền nhau chỉ đẩy một lần).
 */
export async function deliverNotification(event: NotifyEvent, send: DevicePushSender | null, now = Date.now()) {
  // Nhắc giờ tập gửi cả người hẹn buổi đó, giải thưởng và điểm đoán podium thì người nhận là chính họ; mọi loại khác không báo cho chính người làm.
  const candidates = [...new Set(event.recipients)].filter(id => event.kind === "event_reminder" || event.kind === "award" || event.kind === "prediction" || id !== event.actorId);
  if (candidates.length === 0) return { stored: [], pushed: 0 };
  const toggle = toggleOf(event.kind);
  const [disabled, blocked] = await Promise.all([disabledTogglesFor(candidates), blockedAmong(event.actorId, candidates)]);
  const recipients = candidates.filter(id => !blocked.has(id) && !(disabled.get(id) ?? []).includes(toggle));
  if (recipients.length === 0) return { stored: [], pushed: 0 };

  const refId = event.refId ?? null;
  const groupKey = notificationGroupKey(event.kind, event.actorId, refId);
  const existing = await existingNotifications(groupKey, recipients);
  // Cùng một người thích lại bài (bỏ thích rồi thích lại) khi thông báo cũ còn chưa đọc thì không tính thêm.
  let stored = recipients.filter(id => {
    const row = existing.get(id);
    return !(event.kind === "like" && row && row.readAt === null && row.actorId === event.actorId);
  });
  stored = await liveEventRecipients(event, stored);
  if (!stored.length) return { stored: [], pushed: 0 };
  const snippet = notificationSnippet(event.snippet ?? "");
  await upsertNotifications({ kind: event.kind, groupKey, actorId: event.actorId, refId, snippet }, stored, now);
  publishChatEvent(stored, "notify", 0);

  if (!send) return { stored, pushed: 0 };
  const fresh = stored.filter(id => {
    const row = existing.get(id);
    if (row && row.readAt === null) return false;
    // Đang mở trang cộng đồng thì tin nhắn đã hiện ngay trong trang.
    return !((event.kind === "message" || event.kind === "chat_mention") && hasChatListener(id));
  });
  return { stored, pushed: await pushTo(fresh, event, snippet, send, now) };
}

/** Membership can change after a notification page is enumerated. Event
 * notices must use their actual event's live audience immediately before
 * storage and again before push dispatch. Other notification kinds unchanged. */
async function liveEventRecipients(event: NotifyEvent, accountIds: readonly number[]) {
  if (event.kind !== "group_event" && event.kind !== "event_update" && event.kind !== "event_reminder") return [...accountIds];
  if (!event.refId || !accountIds.length) return [];
  const allowed = await groupEventNotificationRecipients(event.refId, accountIds, event.kind !== "group_event");
  return accountIds.filter(id => allowed.has(id));
}

async function pushTo(accountIds: readonly number[], event: NotifyEvent, snippet: string, send: DevicePushSender, now: number) {
  if (accountIds.length === 0) return 0;
  const devices = await listAccountAlertSubscriptions(accountIds);
  if (devices.length === 0) return 0;
  const actor = await findSocialAccount(event.actorId);
  if (!actor) return 0;
  const allowed = new Set(accountIds);
  const isEvent = event.kind === "group_event" || event.kind === "event_update" || event.kind === "event_reminder";
  let pushed = 0;
  for (const device of devices) {
    if (device.accountId === null || !allowed.has(device.accountId)) continue;
    const prefs = sanitizeAlertPrefs(safeJson(device.prefs));
    if (isAlertQuietHour(now, device.tzOffsetMinutes, prefs.quiet)) continue;
    const locale = device.locale === "en" ? "en" : "vi";
    const item = {
      kind: event.kind,
      count: 1,
      snippet,
      actor: { id: actor.id, displayName: actor.displayName, avatarUrl: actor.avatarUrl },
      ref: { postGroupId: null, groupId: null, groupName: null, roomCode: null, conversationId: null, ...event.ref, ...(isEvent ? { eventId: event.refId ?? null } : {}) },
    };
    const text = notificationPushText(item, locale);
    const message: PushMessage = { ...text, url: notificationHref(item, device.accountId), tag: `community-${notificationGroupKey(event.kind, event.actorId, event.refId ?? null)}` };
    // An earlier awaited send can outlive the recipient’s event access.
    // Recheck only a device we are about to dispatch; never reuse an allowed
    // result after another awaited send. A DB error aborts this push page.
    // Check device/account binding as well as event membership. The event
    // lookup incorporates the binding in the same indexed query.
    if (isEvent) {
      if (!event.refId || !(await groupEventNotificationRecipients(event.refId, [device.accountId], event.kind !== "group_event", device.id)).has(device.accountId)) continue;
    } else if (!(await isCurrentAlertSubscriptionBinding(device.id, device.accountId))) continue;
    try {
      await send({ ...device, locale }, message);
      pushed += 1;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await deleteCommunityAlertSubscriptionIfCurrent({ ...device, accountId: device.accountId }).catch(() => undefined);
    }
  }
  return pushed;
}

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

let vapidReady = false;

/** Gửi qua push native khi thiết bị là app, còn lại qua web push. Không có cấu hình nào thì trả null (chỉ có chuông). */
export function createDevicePushSender(): DevicePushSender | null {
  const config = readVapidConfig();
  const native = nativePushStatus();
  if (!config && !native.android && !native.ios) return null;
  if (config && !vapidReady) {
    setVapidDetails(config.subject, config.publicKey, config.privateKey);
    vapidReady = true;
  }
  return async (device, message) => {
    const data = { kind: "community" as const, ...message };
    if (await sendNative(device.endpoint, data, process.env, device.locale)) return;
    if (!config) return;
    await sendNotification({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } }, JSON.stringify(data), { TTL: 6 * 3600, urgency: "normal" });
  };
}

let sender: DevicePushSender | null | undefined;

/**
 * Gửi thông báo mà không bắt yêu cầu đang chạy phải chờ hay hỏng theo: lỗi chỉ ghi log.
 * Các router gọi hàm này sau khi việc chính (theo dõi, thích, nhắn tin…) đã xong.
 */
export function queueNotification(event: NotifyEvent) {
  if (sender === undefined) sender = createDevicePushSender();
  const send = sender;
  void (async () => {
    // Nhóm đông: gửi từng phần để mỗi lần ghi và đọc thiết bị chỉ chạm một ít dòng.
    for (let start = 0; start < event.recipients.length; start += NOTIFY_BATCH)
      await deliverNotification({ ...event, recipients: event.recipients.slice(start, start + NOTIFY_BATCH) }, send)
        .catch(error => console.warn("[Notifications] Deliver failed:", error));
  })();
}

/** Số người nhận tối đa trong một lần ghi thông báo. */
export const NOTIFY_BATCH = 500;

/**
 * Gửi một thông báo cho cả một danh sách dài (thành viên nhóm, người tham gia buổi tập) mà không nạp hết id
 * vào bộ nhớ: page trả từng trang id tăng dần sau afterId.
 */
export async function deliverPaged(event: Omit<NotifyEvent, "recipients">, page: (afterId: number, limit: number) => Promise<number[]>) {
  if (sender === undefined) sender = createDevicePushSender();
  let after = 0;
  for (;;) {
    const ids = await page(after, NOTIFY_BATCH);
    if (!ids.length) return;
    await deliverNotification({ ...event, recipients: ids }, sender).catch(error => console.warn("[Notifications] Deliver failed:", error));
    if (ids.length < NOTIFY_BATCH) return;
    after = ids[ids.length - 1]!;
  }
}
