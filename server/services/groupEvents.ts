import { claimDueGroupEvents, findGroup, groupEventRsvpIdsAfter, groupMemberIdsAfter } from "../db";
import { deliverPaged } from "./notifications";

/** Nhắc người tham gia khi buổi tập còn chưa tới một giờ nữa là bắt đầu. */
import { isFeatureEnabled } from "./siteFeatures";

export const GROUP_EVENT_REMIND_AHEAD_MS = 60 * 60 * 1000;
export const GROUP_EVENT_SWEEP_MS = 5 * 60 * 1000;
const SWEEP_LIMIT = 100;

type EventNotice = { id: number; groupId: number; creatorId: number; title: string; place: string };

function eventSnippet(event: EventNotice) {
  return event.place ? `${event.title} · ${event.place}` : event.title;
}

/** Báo cho mọi thành viên (trừ người hẹn) có buổi tập mới; chạy nền, lỗi chỉ ghi log. */
export function queueGroupEventCreated(event: EventNotice) {
  void (async () => {
    const group = await findGroup(event.groupId);
    if (!group) return;
    await deliverPaged(
      { kind: "group_event", actorId: event.creatorId, refId: event.id, snippet: eventSnippet(event), ref: { groupId: group.id, groupName: group.name } },
      (afterId, limit) => groupMemberIdsAfter(event.groupId, afterId, limit),
    );
  })().catch(error => console.warn("[GroupEvents] Notify failed:", error));
}

/** Báo cho người đã tham gia (trừ người sửa) khi buổi tập đổi giờ hay địa điểm. */
export function queueGroupEventChanged(event: EventNotice) {
  void (async () => {
    const group = await findGroup(event.groupId);
    if (!group) return;
    await deliverPaged(
      { kind: "event_update", actorId: event.creatorId, refId: event.id, snippet: eventSnippet(event), ref: { groupId: group.id, groupName: group.name } },
      (afterId, limit) => groupEventRsvpIdsAfter(event.id, afterId, limit),
    );
  })().catch(error => console.warn("[GroupEvents] Notify failed:", error));
}

/** Một lượt quét: giữ các buổi sắp bắt đầu rồi nhắc người tham gia từng buổi. */
export async function runGroupEventReminderSweep(now = new Date()) {
  const due = await claimDueGroupEvents(now, GROUP_EVENT_REMIND_AHEAD_MS, SWEEP_LIMIT);
  for (const event of due) {
    const group = await findGroup(event.groupId);
    if (!group) continue;
    await deliverPaged(
      { kind: "event_reminder", actorId: event.creatorId, refId: event.id, snippet: eventSnippet(event), ref: { groupId: group.id, groupName: group.name } },
      (afterId, limit) => groupEventRsvpIdsAfter(event.id, afterId, limit),
    );
  }
  return due.length;
}

export function startGroupEventReminders(intervalMs = GROUP_EVENT_SWEEP_MS) {
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    isFeatureEnabled("community")
      .then(enabled => (enabled ? runGroupEventReminderSweep() : 0))
      .catch(error => console.warn("[GroupEvents] Reminder sweep failed:", error))
      .finally(() => {
        running = false;
      });
  }, intervalMs);
  timer.unref?.();
  return () => clearInterval(timer);
}
