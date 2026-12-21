import { describe, expect, it, vi } from "vitest";
import { notifyFriendsBeaten, shortSolveTime } from "./services/dailyBeaten";
import { notificationHref, notificationSentence, toggleOf } from "../shared/notifications";

const row = (accountId: number, elapsedMs: number, penalty: "none" | "+2" | "DNF" = "none") => ({ accountId, displayName: `P${accountId}`, avatarUrl: null, elapsedMs, penalty, days: 1 });

describe("notifyFriendsBeaten", () => {
  it("báo cho bạn bè chậm hơn, kể cả DNF, bỏ qua người nhanh hơn", async () => {
    const send = vi.fn();
    const topDailyResults = vi.fn(async () => [row(2, 7_000), row(3, 9_000), row(4, 8_500, "+2"), row(5, 6_000, "DNF")]);
    const event = await notifyFriendsBeaten({ accountId: 1, dateKey: "2026-12-21", eventId: "333", elapsedMs: 8_120, penalty: "none" }, send, { listFriendIds: async () => [2, 3, 4, 5], topDailyResults });
    expect(topDailyResults).toHaveBeenCalledWith("2026-12-21", "333", 1_000, [2, 3, 4, 5]);
    expect(event?.recipients).toEqual([3, 4, 5]);
    expect(event?.kind).toBe("daily_beaten");
    expect(event?.snippet).toBe("3×3×3 · 8.12");
    expect(send).toHaveBeenCalledOnce();
  });

  it("DNF hay không có bạn thì không báo gì", async () => {
    const send = vi.fn();
    const deps = { listFriendIds: async () => [2], topDailyResults: async () => [row(2, 9_000)] };
    expect(await notifyFriendsBeaten({ accountId: 1, dateKey: "d", eventId: "333", elapsedMs: 5_000, penalty: "DNF" }, send, deps)).toBeNull();
    expect(await notifyFriendsBeaten({ accountId: 1, dateKey: "d", eventId: "333", elapsedMs: 5_000, penalty: "none" }, send, { ...deps, listFriendIds: async () => [] })).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it("định dạng thời gian ngắn", () => {
    expect(shortSolveTime(8_123)).toBe("8.12");
    expect(shortSolveTime(65_400)).toBe("1:05.40");
  });

  it("mở trang Thử thách ngày và tắt được riêng", () => {
    const item = { kind: "daily_beaten" as const, count: 1, actor: { id: 2, displayName: "Huy", avatarUrl: "" }, ref: { postGroupId: null, groupId: null, groupName: null, roomCode: null, conversationId: null } };
    expect(notificationHref(item, 1)).toBe("/daily");
    expect(notificationSentence(item, "vi")).toContain("Huy vừa vượt");
    expect(toggleOf("daily_beaten")).toBe("daily");
  });
});
