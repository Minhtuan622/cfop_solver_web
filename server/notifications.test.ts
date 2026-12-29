import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", async () => {
  const notifications = await vi.importActual<typeof import("./db/notifications")>("./db/notifications");
  const social = await vi.importActual<typeof import("./db/social")>("./db/social");
  const alerts = await vi.importActual<typeof import("./db/alerts")>("./db/alerts");
  return { ...Object.fromEntries(
    Object.entries({ ...notifications, ...social, ...alerts }).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value])
  ), groupEventNotificationRecipients: vi.fn(), isCurrentAlertSubscriptionBinding: vi.fn(), deleteCommunityAlertSubscriptionIfCurrent: vi.fn() };
});
vi.mock("./services/chatEventBus", () => ({ publishChatEvent: vi.fn(), hasChatListener: vi.fn(() => false) }));

import * as db from "./db";
import { appRouter } from "./routers";
import { hasChatListener, publishChatEvent } from "./services/chatEventBus";
import { deliverNotification, type DevicePushSender } from "./services/notifications";
import {
  notificationGroupKey,
  notificationHref,
  notificationPushText,
  notificationSentence,
  notificationSnippet,
  parseDisabledToggles,
  toggleOf,
  type NotificationItem,
} from "../shared/notifications";

const mocked = vi.mocked(db);

const actor = { id: 9, displayName: "Lan", avatarUrl: "" };
const emptyRef = { postGroupId: null, groupId: null, groupName: null, roomCode: null, conversationId: null };

/** 12 giờ trưa giờ Việt Nam, ngoài giờ yên lặng mặc định. */
const MIDDAY = Date.UTC(2026, 11, 17, 5);

function device(accountId: number, extra: Record<string, unknown> = {}) {
  return { id: accountId * 10, accountId, endpoint: `https://push.example/${accountId}`, p256dh: "k", auth: "a", locale: "vi", tzOffsetMinutes: -420, prefs: "{}", ...extra };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocked.disabledTogglesFor.mockResolvedValue(new Map());
  mocked.blockedAmong.mockResolvedValue(new Set());
  mocked.existingNotifications.mockResolvedValue(new Map());
  mocked.upsertNotifications.mockResolvedValue(undefined as never);
  mocked.listAccountAlertSubscriptions.mockResolvedValue([]);
  mocked.isCurrentAlertSubscriptionBinding.mockResolvedValue(true);
  mocked.deleteCommunityAlertSubscriptionIfCurrent.mockResolvedValue(undefined as never);
  mocked.findSocialAccount.mockResolvedValue({ ...actor, wcaId: null, isPrivate: false } as never);
  mocked.groupEventNotificationRecipients.mockImplementation(async (_id, recipients) => new Set(recipients));
  vi.mocked(hasChatListener).mockReturnValue(false);
});

describe("deliverNotification", () => {
  it("skips the actor, people who blocked each other and people who turned the kind off", async () => {
    mocked.blockedAmong.mockResolvedValue(new Set([3]));
    mocked.disabledTogglesFor.mockResolvedValue(new Map([[4, ["follow" as const]]]));
    const result = await deliverNotification({ kind: "follow_request", actorId: 9, recipients: [9, 3, 4, 5, 5] }, null);
    expect(result.stored).toEqual([5]);
    expect(mocked.upsertNotifications).toHaveBeenCalledWith(
      { kind: "follow_request", groupKey: "follow_request:9", actorId: 9, refId: null, snippet: "" },
      [5],
      expect.any(Number)
    );
    expect(publishChatEvent).toHaveBeenCalledWith([5], "notify", 0);
  });

  it.each(["group_event", "event_reminder", "event_update"] as const)("uses the actual event reference in a %s push", async kind => {
    mocked.listAccountAlertSubscriptions.mockResolvedValue([device(5)] as never);
    const send = vi.fn<DevicePushSender>().mockResolvedValue(undefined);
    await deliverNotification({ kind, actorId: 9, recipients: [5], refId: 40, ref: { groupId: 10, eventId: 99 } }, send, MIDDAY);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ accountId: 5 }), expect.objectContaining({ url: "/community/g/10?event=40" }));
  });

  it("rechecks event audience before storing, dropping a removed RSVP recipient", async () => {
    mocked.groupEventNotificationRecipients.mockResolvedValue(new Set([5]));
    const result = await deliverNotification({ kind: "event_update", actorId: 9, recipients: [3, 5], refId: 40, snippet: "Private location" }, null);
    expect(mocked.groupEventNotificationRecipients).toHaveBeenCalledWith(40, [3, 5], true);
    expect(result.stored).toEqual([5]);
    expect(mocked.upsertNotifications).toHaveBeenCalledWith(expect.objectContaining({ kind: "event_update" }), [5], expect.any(Number));
  });

  it("rechecks current member and RSVP before push, including removal after storage", async () => {
    mocked.groupEventNotificationRecipients.mockResolvedValueOnce(new Set([3, 5])).mockResolvedValueOnce(new Set());
    mocked.listAccountAlertSubscriptions.mockResolvedValue([device(3), device(5)] as never);
    const send = vi.fn<DevicePushSender>().mockResolvedValue(undefined);
    const result = await deliverNotification({ kind: "event_reminder", actorId: 9, recipients: [3, 5], refId: 40, snippet: "Private location" }, send, MIDDAY);
    expect(mocked.groupEventNotificationRecipients).toHaveBeenCalledTimes(3);
    expect(mocked.groupEventNotificationRecipients).toHaveBeenNthCalledWith(1, 40, [3, 5], true);
    expect(mocked.groupEventNotificationRecipients).toHaveBeenNthCalledWith(2, 40, [3], true, 30);
    expect(mocked.groupEventNotificationRecipients).toHaveBeenNthCalledWith(3, 40, [5], true, 50);
    expect(result.pushed).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ accountId: 5 }), expect.anything());
  });

  it.each([
    { kind: "event_reminder" as const, devices: [device(3), device(5), device(7)], revoked: [5], expected: [30, 70] },
    { kind: "event_update" as const, devices: [device(3), device(3, { id: 31 }), device(5)], revoked: [3], expected: [30, 50] },
    { kind: "group_event" as const, devices: [device(3), device(5), device(7)], revoked: [3, 5, 7], expected: [30] },
  ])("rechecks $kind after an earlier device send awaits", async ({ kind, devices, revoked, expected }) => {
    const live = new Set([3, 5, 7]);
    mocked.groupEventNotificationRecipients.mockImplementation(async (_id, ids) => new Set(ids.filter(id => live.has(id))));
    mocked.listAccountAlertSubscriptions.mockResolvedValue(devices as never);
    const sent: number[] = [];
    const send = vi.fn<DevicePushSender>(async d => {
      sent.push(d.id);
      if (sent.length === 1) {
        await Promise.resolve();
        for (const id of revoked) live.delete(id);
      }
    });
    const result = await deliverNotification({ kind, actorId: 9, recipients: [3, 5, 7], refId: 40, snippet: "Synthetic" }, send, MIDDAY);
    expect(sent).toEqual(expected);
    expect(result.pushed).toBe(expected.length);
  });

  it("fails closed when fresh event audience cannot be checked", async () => {
    let unavailable = false;
    mocked.groupEventNotificationRecipients.mockImplementation(async (_id, ids) => {
      if (unavailable) throw new Error("synthetic DB outage");
      return new Set(ids);
    });
    mocked.listAccountAlertSubscriptions.mockResolvedValue([device(3), device(5)] as never);
    const sent: number[] = [];
    const send = vi.fn<DevicePushSender>(async d => { sent.push(d.id); unavailable = true; });
    await expect(deliverNotification({ kind: "event_update", actorId: 9, recipients: [3, 5], refId: 40 }, send, MIDDAY)).rejects.toThrow("synthetic DB outage");
    expect(sent).toEqual([30]);
  });

  it("does not recheck event audience for devices suppressed by quiet hours", async () => {
    const quiet = JSON.stringify({ quiet: { enabled: true, startHour: 0, endHour: 23 } });
    mocked.listAccountAlertSubscriptions.mockResolvedValue([device(5, { prefs: quiet, tzOffsetMinutes: 0 })] as never);
    const send = vi.fn<DevicePushSender>(async () => undefined);
    await deliverNotification({ kind: "event_reminder", actorId: 9, recipients: [5], refId: 40 }, send, Date.UTC(2026, 11, 17, 12));
    expect(send).not.toHaveBeenCalled();
    expect(mocked.groupEventNotificationRecipients).toHaveBeenCalledTimes(1);
    expect(mocked.isCurrentAlertSubscriptionBinding).not.toHaveBeenCalled();
  });

  it.each([
    ["event_reminder", "logout"], ["event_update", "rebind"], ["group_event", "delete"],
    ["comment", "logout"], ["message", "rebind"], ["follow", "delete"],
  ] as const)("checks current binding before queued %s after %s", async (kind, change) => {
    const binding = new Map<number, number | null>([[30, 3], [50, 5], [70, 7]]);
    mocked.groupEventNotificationRecipients.mockImplementation(async (_id, ids, _rsvp, subscriptionId) =>
      new Set(ids.filter(id => subscriptionId === undefined || binding.get(subscriptionId) === id)));
    mocked.isCurrentAlertSubscriptionBinding.mockImplementation(async (id, accountId) => binding.get(id) === accountId);
    mocked.listAccountAlertSubscriptions.mockResolvedValue([device(3), device(5), device(7)] as never);
    const sent: number[] = [];
    const send = vi.fn<DevicePushSender>(async device => {
      sent.push(device.id);
      if (sent.length === 1) {
        await Promise.resolve();
        if (change === "delete") binding.delete(50);
        else binding.set(50, change === "logout" ? null : 7);
      }
    });
    const result = await deliverNotification({ kind, actorId: 9, recipients: [3, 5, 7], refId: 40 }, send, MIDDAY);
    expect(sent).toEqual([30, 70]);
    expect(result.pushed).toBe(2);
    if (kind === "event_reminder" || kind === "event_update" || kind === "group_event") {
      expect(mocked.isCurrentAlertSubscriptionBinding).not.toHaveBeenCalled();
    } else {
      expect(mocked.groupEventNotificationRecipients).not.toHaveBeenCalled();
      expect(mocked.isCurrentAlertSubscriptionBinding).toHaveBeenCalledTimes(3);
    }
  });

  it("checks a second subscription for the same event recipient independently", async () => {
    const binding = new Map<number, number | null>([[30, 3], [31, 3], [50, 5]]);
    mocked.groupEventNotificationRecipients.mockImplementation(async (_id, ids, _rsvp, subscriptionId) =>
      new Set(ids.filter(id => subscriptionId === undefined || binding.get(subscriptionId) === id)));
    mocked.listAccountAlertSubscriptions.mockResolvedValue([device(3), device(3, { id: 31 }), device(5)] as never);
    const sent: number[] = [];
    const send = vi.fn<DevicePushSender>(async d => { sent.push(d.id); binding.set(31, null); });
    await deliverNotification({ kind: "event_update", actorId: 9, recipients: [3, 5], refId: 40 }, send, MIDDAY);
    expect(sent).toEqual([30, 50]);
  });

  it("fails closed when an ordinary queued subscription cannot be checked", async () => {
    let unavailable = false;
    mocked.isCurrentAlertSubscriptionBinding.mockImplementation(async () => {
      if (unavailable) throw new Error("synthetic binding outage");
      return true;
    });
    mocked.listAccountAlertSubscriptions.mockResolvedValue([device(3), device(5)] as never);
    const sent: number[] = [];
    const send = vi.fn<DevicePushSender>(async d => { sent.push(d.id); unavailable = true; });
    await expect(deliverNotification({ kind: "comment", actorId: 9, recipients: [3, 5], refId: 40 }, send, MIDDAY)).rejects.toThrow("synthetic binding outage");
    expect(sent).toEqual([30]);
  });

  it("does not delete a rebound subscription after an earlier send returns 410", async () => {
    const current = { ...device(3) };
    mocked.listAccountAlertSubscriptions.mockResolvedValue([{ ...current }] as never);
    const rows = new Map([[30, current]]);
    mocked.deleteAlertSubscriptionById.mockImplementation(async id => { rows.delete(id); });
    mocked.deleteCommunityAlertSubscriptionIfCurrent.mockImplementation(async expected => {
      const row = rows.get(expected.id);
      if (row && row.accountId === expected.accountId && row.endpoint === expected.endpoint && row.p256dh === expected.p256dh && row.auth === expected.auth) rows.delete(expected.id);
    });
    const send = vi.fn<DevicePushSender>(async () => {
      await Promise.resolve();
      current.accountId = 7;
      current.p256dh = "new-synthetic";
      throw Object.assign(new Error("gone"), { statusCode: 410 });
    });
    expect((await deliverNotification({ kind: "follow", actorId: 9, recipients: [3] }, send, MIDDAY)).pushed).toBe(0);
    expect(rows.get(30)?.accountId).toBe(7);
    expect(mocked.deleteAlertSubscriptionById).not.toHaveBeenCalled();
  });

  it("does not store or push deleted-event or nonmember notifications", async () => {
    mocked.groupEventNotificationRecipients.mockResolvedValue(new Set());
    const result = await deliverNotification({ kind: "group_event", actorId: 9, recipients: [3], refId: 40 }, null);
    expect(mocked.groupEventNotificationRecipients).toHaveBeenCalledWith(40, [3], false);
    expect(result).toEqual({ stored: [], pushed: 0 });
    expect(mocked.upsertNotifications).not.toHaveBeenCalled();
  });

  it("reminds the organizer of their own session too", async () => {
    const result = await deliverNotification({ kind: "event_reminder", actorId: 9, recipients: [9, 5], refId: 40 }, null);
    expect(result.stored).toEqual([9, 5]);
  });

  it("does nothing when nobody is left", async () => {
    const result = await deliverNotification({ kind: "like", actorId: 9, recipients: [9] }, null);
    expect(result).toEqual({ stored: [], pushed: 0 });
    expect(mocked.upsertNotifications).not.toHaveBeenCalled();
  });

  it("does not count the same person liking again while the old notice is unread", async () => {
    mocked.existingNotifications.mockResolvedValue(new Map([[5, { accountId: 5, actorId: 9, readAt: null }]]));
    const result = await deliverNotification({ kind: "like", actorId: 9, recipients: [5], refId: 1 }, null);
    expect(result.stored).toEqual([]);
  });

  it("pushes only when the notice turns unread and outside quiet hours", async () => {
    const send = vi.fn<DevicePushSender>(async () => undefined);
    mocked.existingNotifications.mockResolvedValue(
      new Map([
        [5, { accountId: 5, actorId: 2, readAt: null }],
        [6, { accountId: 6, actorId: 2, readAt: 1 }],
      ])
    );
    mocked.listAccountAlertSubscriptions.mockResolvedValue([device(6), device(7)] as never);
    const result = await deliverNotification({ kind: "comment", actorId: 9, recipients: [5, 6, 7], refId: 1, snippet: "  Sub   10 " }, send, MIDDAY);
    expect(mocked.listAccountAlertSubscriptions).toHaveBeenCalledWith([6, 7]);
    expect(result).toEqual({ stored: [5, 6, 7], pushed: 2 });
    expect(mocked.groupEventNotificationRecipients).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ endpoint: "https://push.example/6", locale: "vi" }),
      { title: "Lan đã bình luận về bài viết của bạn.", body: "Sub 10", url: "/community/u/6", tag: "community-comment:1" }
    );
  });

  it("keeps quiet hours of the device", async () => {
    const send = vi.fn<DevicePushSender>(async () => undefined);
    const quiet = JSON.stringify({ quiet: { enabled: true, startHour: 0, endHour: 23 } });
    mocked.listAccountAlertSubscriptions.mockResolvedValue([device(5, { prefs: quiet, tzOffsetMinutes: 0 })] as never);
    const noon = Date.UTC(2026, 11, 17, 12);
    await deliverNotification({ kind: "follow", actorId: 9, recipients: [5] }, send, noon);
    expect(send).not.toHaveBeenCalled();
    expect(mocked.isCurrentAlertSubscriptionBinding).not.toHaveBeenCalled();
  });

  it("does not push a message to someone who has the community page open", async () => {
    const send = vi.fn<DevicePushSender>(async () => undefined);
    vi.mocked(hasChatListener).mockReturnValue(true);
    mocked.listAccountAlertSubscriptions.mockResolvedValue([device(5)] as never);
    const result = await deliverNotification({ kind: "message", actorId: 9, recipients: [5], refId: 3, snippet: "hi" }, send, MIDDAY);
    expect(result).toEqual({ stored: [5], pushed: 0 });
  });

  it("forgets a device the push service no longer knows", async () => {
    const send = vi.fn<DevicePushSender>(async () => {
      throw Object.assign(new Error("gone"), { statusCode: 410 });
    });
    mocked.listAccountAlertSubscriptions.mockResolvedValue([device(5)] as never);
    await deliverNotification({ kind: "follow", actorId: 9, recipients: [5] }, send, MIDDAY);
    expect(mocked.deleteCommunityAlertSubscriptionIfCurrent).toHaveBeenCalledWith(expect.objectContaining({ id: 50, accountId: 5 }));
    expect(mocked.deleteAlertSubscriptionById).not.toHaveBeenCalled();
  });
});

describe("notification text", () => {
  const item = (extra: Partial<NotificationItem>): NotificationItem => ({
    id: 1,
    kind: "like",
    count: 1,
    snippet: "",
    updatedAt: 0,
    read: false,
    actor,
    ref: emptyRef,
    ...extra,
  });

  it("groups likes and comments by post, others by person", () => {
    expect(notificationGroupKey("like", 9, 4)).toBe("like:4");
    expect(notificationGroupKey("friend_request", 9, null)).toBe("friend_request:9");
  });

  it("writes who did what", () => {
    expect(notificationSentence(item({ count: 3 }), "vi")).toBe("Lan và 2 người khác đã thích bài viết của bạn.");
    expect(notificationSentence(item({ kind: "follow" }), "en")).toMatch(/^Lan /);
  });

  it("words session and post mention notices and maps them to their switches", () => {
    const group = { ...emptyRef, groupId: 10, groupName: "CLB Sài Gòn" };
    expect(notificationSentence(item({ kind: "group_event", ref: group }), "vi")).toBe("Lan đã hẹn một buổi tập mới trong nhóm CLB Sài Gòn.");
    expect(notificationSentence(item({ kind: "event_reminder", ref: group }), "vi")).toBe("Buổi tập của nhóm CLB Sài Gòn sẽ bắt đầu trong vòng một giờ nữa.");
    expect(notificationSentence(item({ kind: "post_mention" }), "vi")).toBe("Lan đã nhắc đến bạn trong một bài viết.");
    expect(notificationHref(item({ kind: "event_reminder", ref: group }), 5)).toBe("/community/g/10");
    expect(notificationHref(item({ kind: "post_mention", ref: { ...emptyRef, postId: 12 } }), 5)).toBe("/community/p/12");
    expect(toggleOf("event_reminder")).toBe("group_event");
    expect(toggleOf("post_mention")).toBe("mention");
    expect(notificationGroupKey("group_event", 9, 40)).toBe("group_event:40");
  });

  it("opens only valid exact session notifications, preserving group fallbacks and invites", () => {
    for (const kind of ["group_event", "event_reminder", "event_update"] as const) {
      const ref = { ...emptyRef, groupId: 10, eventId: 40 };
      expect(notificationHref(item({ kind, ref }), 5)).toBe("/community/g/10?event=40");
      for (const invalid of [null, 0, -1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
        expect(notificationHref(item({ kind, ref: { ...ref, eventId: invalid } }), 5)).toBe("/community/g/10");
      }
      expect(notificationHref(item({ kind, ref: { ...ref, groupId: null } }), 5)).toBe("/community/groups");
    }
    expect(notificationHref(item({ kind: "group_invite", ref: { ...emptyRef, groupId: 10, eventId: 40 } }), 5)).toBe("/community/g/10");
  });

  it("opens the right page", () => {
    expect(notificationHref(item({ kind: "friend_request" }), 5)).toBe("/community/friends");
    expect(notificationHref(item({ kind: "message", ref: { ...emptyRef, conversationId: 7 } }), 5)).toBe("/community/chat/7");
    expect(notificationHref(item({ kind: "room_invite", ref: { ...emptyRef, roomCode: "ABC123" } }), 5)).toBe("/rooms/ABC123");
    expect(notificationHref(item({ kind: "follow" }), 5)).toBe("/community/u/9");
  });

  it("shows a message as the text from its sender", () => {
    expect(notificationPushText(item({ kind: "message", snippet: "Tối nay luyện OH không?" }), "vi")).toEqual({ title: "Lan", body: "Tối nay luyện OH không?" });
  });

  it("treats a mention in group chat as a mention that opens the chat", () => {
    const mention = item({ kind: "chat_mention", ref: { ...emptyRef, conversationId: 8, groupName: "CLB Rubik" } });
    expect(toggleOf("chat_mention")).toBe("mention");
    expect(notificationGroupKey("chat_mention", 9, 8)).toBe("chat_mention:8");
    expect(notificationHref(mention, 5)).toBe("/community/chat/8");
    expect(notificationSentence(mention, "vi")).toBe("Lan đã nhắc đến bạn trong nhóm CLB Rubik.");
    expect(notificationSentence({ ...mention, count: 3 }, "vi")).toBe("Lan và mọi người đã nhắc đến bạn 3 lần trong nhóm CLB Rubik.");
  });

  it("shortens long text and ignores unknown toggles", () => {
    expect(notificationSnippet("a".repeat(200))).toHaveLength(160);
    expect(parseDisabledToggles("like,nope,message")).toEqual(["like", "message"]);
  });
});

describe("notifications router", () => {
  const caller = (accountId: number | null) =>
    appRouter.createCaller({
      cfopAccount: accountId === null ? null : { id: accountId },
      req: { headers: {}, socket: { remoteAddress: `10.9.${accountId ?? 0}.1` } },
      res: { setHeader: vi.fn() },
    } as unknown as TrpcContext);

  it("needs an account", async () => {
    await expect(caller(null).notifications.unreadCount()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("marks everything or chosen rows read", async () => {
    await caller(5).notifications.markRead({});
    expect(mocked.markNotificationsRead).toHaveBeenLastCalledWith(5, {});
    await caller(5).notifications.markRead({ ids: [1, 2] });
    expect(mocked.markNotificationsRead).toHaveBeenLastCalledWith(5, { ids: [1, 2] });
  });

  it("saves only known toggles", async () => {
    mocked.getNotificationSettings.mockResolvedValue(["like"]);
    await expect(caller(5).notifications.updateSettings({ disabled: ["like"] })).resolves.toEqual({ disabled: ["like"] });
    await expect(caller(5).notifications.updateSettings({ disabled: ["nope" as never] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
