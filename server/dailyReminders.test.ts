import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
  played: {} as Record<number, string[]>,
  marked: [] as Array<[number, string]>,
  removed: [] as number[],
}));

vi.mock("./db", () => ({
  listDailyReminderSubscriptions: async () => db.rows,
  listAccountDailyDateKeys: async (accountId: number) => db.played[accountId] ?? [],
  markDailyReminderSent: async (id: number, key: string) => {
    db.marked.push([id, key]);
  },
  deletePushSubscriptionById: async (id: number) => {
    db.removed.push(id);
  },
}));

import { isDailyReminderHour, runDailyReminderSweep } from "./services/dailyReminders";

const row = (over: Record<string, unknown> = {}) => ({
  id: 1,
  accountId: 10,
  endpoint: "https://fcm.googleapis.com/fcm/send/abc",
  p256dh: "p",
  auth: "a",
  tzOffsetMinutes: -420, // giờ Việt Nam: UTC+7
  ...over,
});

// 20:00 giờ Việt Nam ngày 2026-11-29 = 13:00 UTC cùng ngày.
const EVENING_VN = Date.UTC(2026, 10, 29, 13, 0, 0);

beforeEach(() => {
  db.rows = [];
  db.played = {};
  db.marked = [];
  db.removed = [];
});

describe("nhắc thử thách hằng ngày", () => {
  it("chỉ nhắc trong khung 19:00–22:00 giờ địa phương", () => {
    expect(isDailyReminderHour(EVENING_VN, -420)).toBe(true);
    expect(isDailyReminderHour(Date.UTC(2026, 10, 29, 11, 59), -420)).toBe(false); // 18:59
    expect(isDailyReminderHour(Date.UTC(2026, 10, 29, 15, 0), -420)).toBe(false); // 22:00
  });

  it("gửi kèm chuỗi ngày đang giữ rồi đánh dấu đã nhắc hôm nay", async () => {
    db.rows = [row()];
    db.played[10] = ["2026-11-28", "2026-11-27", "2026-11-26"];
    const send = vi.fn(async () => undefined);
    const result = await runDailyReminderSweep(send, EVENING_VN);
    expect(result).toEqual({ sent: 1, skipped: 0, removed: 0 });
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ id: 1, streak: 3 }));
    expect(db.marked).toEqual([[1, "2026-11-29"]]);
  });

  it("đã giải hôm nay thì không nhắc nhưng được đánh dấu xong", async () => {
    db.rows = [row()];
    db.played[10] = ["2026-11-29"];
    const send = vi.fn(async () => undefined);
    const result = await runDailyReminderSweep(send, EVENING_VN);
    expect(send).not.toHaveBeenCalled();
    expect(result.skipped).toBe(1);
    expect(db.marked).toEqual([[1, "2026-11-29"]]);
  });

  it("ngoài khung giờ thì bỏ qua và không đánh dấu, để lần quét sau trong khung vẫn nhắc được", async () => {
    db.rows = [row()];
    const send = vi.fn(async () => undefined);
    const result = await runDailyReminderSweep(send, Date.UTC(2026, 10, 29, 3, 0)); // 10:00 giờ Việt Nam
    expect(send).not.toHaveBeenCalled();
    expect(result.skipped).toBe(1);
    expect(db.marked).toEqual([]);
  });

  it("thiết bị hết hạn (410) bị xoá; lỗi khác thì thử lại lần sau", async () => {
    db.rows = [row({ id: 1 }), row({ id: 2 })];
    const send = vi.fn(async (target: { id: number }) => {
      throw Object.assign(new Error("x"), { statusCode: target.id === 1 ? 410 : 500 });
    });
    const result = await runDailyReminderSweep(send, EVENING_VN);
    expect(result).toEqual({ sent: 0, skipped: 1, removed: 1 });
    expect(db.removed).toEqual([1]);
    expect(db.marked).toEqual([]);
  });
});
