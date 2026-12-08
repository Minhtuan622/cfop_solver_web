import { describe, expect, it, vi } from "vitest";
import { alertMatches, alertText, DEFAULT_ALERT_PREFS, formatAlertAttempt, isAlertQuietHour, sanitizeAlertPrefs, type AlertPayload } from "../shared/wcaAlerts";

const db = vi.hoisted(() => ({
  inserted: [] as Array<Record<string, unknown>>,
  count: 0,
  subscriptions: [] as Array<Record<string, unknown>>,
  events: [] as Array<Record<string, unknown>>,
  cursor: {} as Record<number, number>,
  removed: [] as number[],
}));

vi.mock("./db", () => ({
  countAlertEvents: async () => db.count,
  insertAlertEvents: async (events: Array<Record<string, unknown>>) => {
    db.inserted.push(...events);
    return events.length;
  },
  pruneAlertEvents: async () => undefined,
  listAlertSubscriptions: async () => db.subscriptions,
  listAlertEvents: async ({ afterId }: { afterId?: number }) => db.events.filter(event => (event.id as number) > (afterId ?? 0)).sort((a, b) => (b.id as number) - (a.id as number)),
  setAlertCursor: async (id: number, last: number) => {
    db.cursor[id] = last;
  },
  deleteAlertSubscriptionById: async (id: number) => {
    db.removed.push(id);
  },
}));

import { competitionEvents, recordEvents, runAlertDelivery, runAlertDetection } from "./services/wcaAlerts";

const NOW = Date.UTC(2026, 11, 6, 10, 0, 0);
const record = (over: Record<string, unknown> = {}) => ({
  id: "x",
  tag: "NR",
  type: "single" as const,
  eventId: "333",
  attemptResult: 612,
  personName: "A B",
  wcaId: "2020ABCD01",
  countryIso2: "VN",
  competitionId: "Comp2026",
  competitionName: "Comp 2026",
  enteredAt: new Date(NOW - 3_600_000).toISOString(),
  ...over,
});

describe("lọc thông báo theo cài đặt", () => {
  const wr: AlertPayload = { kind: "record", tag: "WR", type: "single", eventId: "333", value: 350, personName: "X", wcaId: null, countryIso2: "US", continentId: "_North America", competitionId: null, competitionName: "" };
  it("WR luôn gửi dù quốc gia khác, trừ khi người dùng tắt môn hoặc loại", () => {
    const prefs = sanitizeAlertPrefs({});
    expect(alertMatches(wr, prefs)).toBe(true);
    expect(alertMatches(wr, { ...prefs, disabledEvents: ["333"] })).toBe(false);
    expect(alertMatches(wr, { ...prefs, types: { single: false, average: true } })).toBe(false);
  });
  it("NR theo quốc gia, CR theo châu lục", () => {
    const prefs = sanitizeAlertPrefs({ countries: ["VN", "JP"], continents: ["_Asia"] });
    expect(alertMatches({ ...wr, tag: "NR", countryIso2: "JP" }, prefs)).toBe(true);
    expect(alertMatches({ ...wr, tag: "NR", countryIso2: "US" }, prefs)).toBe(false);
    expect(alertMatches({ ...wr, tag: "CR", continentId: "_Asia" }, prefs)).toBe(true);
    expect(alertMatches({ ...wr, tag: "CR", continentId: "_Europe" }, prefs)).toBe(false);
  });
  it("giải đấu chỉ báo cho quốc gia đã chọn và theo từng loại", () => {
    const base = { competitionId: "C", name: "C", countryIso2: "VN", city: "HCM", startDate: "2026-12-20", endDate: "2026-12-21" };
    const prefs = sanitizeAlertPrefs({ competitions: { announced: true, registration: false, start: true } });
    expect(alertMatches({ kind: "comp-new", ...base }, prefs)).toBe(true);
    expect(alertMatches({ kind: "comp-reg", ...base, within: 1, closesAt: "x" }, prefs)).toBe(false);
    expect(alertMatches({ kind: "comp-new", ...base, countryIso2: "US" }, prefs)).toBe(false);
  });
  it("sanitize loại bỏ dữ liệu bẩn và quay về mặc định", () => {
    const prefs = sanitizeAlertPrefs({ countries: ["vn", "VN", "<x>", 5], quiet: { startHour: 99 }, tags: "x" });
    expect(prefs.countries).toEqual(["VN"]);
    expect(prefs.quiet.startHour).toBe(DEFAULT_ALERT_PREFS.quiet.startHour);
    expect(prefs.tags.WR).toBe(true);
  });
});

describe("giờ yên tĩnh và nội dung", () => {
  it("khung qua nửa đêm 22:00 đến 07:00 theo giờ địa phương", () => {
    const quiet = { enabled: true, startHour: 22, endHour: 7 };
    const at = (utcHour: number) => Date.UTC(2026, 11, 6, utcHour, 0); // giờ Việt Nam = UTC+7 → tz -420
    expect(isAlertQuietHour(at(16), -420, quiet)).toBe(true); // 23:00
    expect(isAlertQuietHour(at(23), -420, quiet)).toBe(true); // 06:00
    expect(isAlertQuietHour(at(0), -420, quiet)).toBe(false); // 07:00
    expect(isAlertQuietHour(at(16), -420, { ...quiet, enabled: false })).toBe(false);
  });
  it("định dạng kết quả và văn bản hai ngôn ngữ", () => {
    expect(formatAlertAttempt("333", "single", 350)).toBe("3.50");
    expect(formatAlertAttempt("333", "average", 6123)).toBe("1:01.23");
    expect(formatAlertAttempt("333fm", "single", 21)).toBe("21");
    const payload: AlertPayload = { kind: "record", tag: "WR", type: "average", eventId: "333", value: 405, personName: "X", wcaId: null, countryIso2: "US", continentId: null, competitionId: "Open2026", competitionName: "Open 2026" };
    expect(alertText(payload, "vi").body).toContain("kỷ lục thế giới");
    expect(alertText(payload, "en").body).toContain("World Record");
    expect(alertText(payload, "en").url).toBe("/wca/competitions/Open2026");
  });
});

describe("phát hiện sự kiện", () => {
  it("kỷ lục: bỏ qua tin quá 3 ngày và gắn châu lục theo quốc gia", () => {
    const events = recordEvents([record(), record({ enteredAt: new Date(NOW - 5 * 86_400_000).toISOString(), attemptResult: 700 })] as never, new Map([["VN", "_Asia"]]), NOW, false);
    expect(events).toHaveLength(1);
    expect(JSON.parse(events[0]!.payload as string).continentId).toBe("_Asia");
    expect(events[0]!.silent).toBe(false);
  });
  it("giải: chỉ báo 'mới' khi announced_at còn mới; hạn đăng ký và ngày thi theo mốc 7/1 ngày", () => {
    const day = 86_400_000;
    const events = competitionEvents(
      [
        { id: "New1", name: "N", start_date: "2026-12-30", end_date: "2026-12-30", country_iso2: "VN", announced_at: new Date(NOW - day).toISOString(), registration_close: new Date(NOW + 3 * day).toISOString() },
        { id: "Old1", name: "O", start_date: "2026-12-07", end_date: "2026-12-07", country_iso2: "VN", announced_at: new Date(NOW - 60 * day).toISOString(), registration_close: new Date(NOW + 5 * 3_600_000).toISOString() },
        { id: "Gone", name: "G", start_date: "2026-12-07", end_date: "2026-12-07", country_iso2: "VN", cancelled_at: "2026-12-01T00:00:00Z" },
      ],
      NOW,
      false
    );
    const byKey = Object.fromEntries(events.map(event => [event.dedupeKey, event]));
    expect(byKey["comp-new:New1"]!.silent).toBe(false);
    expect(byKey["comp-new:Old1"]!.silent).toBe(true);
    expect(byKey["comp-reg:7:New1"]).toBeDefined();
    expect(byKey["comp-reg:1:Old1"]).toBeDefined();
    expect(byKey["comp-start:1:Old1"]).toBeDefined();
    expect(Object.keys(byKey).some(key => key.includes("Gone"))).toBe(false);
  });
  it("giải sắp mở đăng ký trong 24 giờ thì báo một lần, mở xa hơn thì không", () => {
    const hour = 3_600_000;
    const events = competitionEvents(
      [
        { id: "Soon", name: "S", start_date: "2027-02-01", end_date: "2027-02-01", country_iso2: "VN", registration_open: new Date(NOW + 5 * hour).toISOString() },
        { id: "Far", name: "F", start_date: "2027-02-01", end_date: "2027-02-01", country_iso2: "VN", registration_open: new Date(NOW + 72 * hour).toISOString() },
        { id: "Past", name: "P", start_date: "2027-02-01", end_date: "2027-02-01", country_iso2: "VN", registration_open: new Date(NOW - hour).toISOString() },
      ],
      NOW,
      false
    );
    const keys = events.map(event => event.dedupeKey);
    expect(keys).toContain("comp-open:Soon");
    expect(keys).not.toContain("comp-open:Far");
    expect(keys).not.toContain("comp-open:Past");
    expect(alertMatches({ kind: "comp-open", competitionId: "Soon", name: "S", countryIso2: "VN", city: "", startDate: "x", endDate: "x", opensAt: "x" }, sanitizeAlertPrefs({ countries: ["VN"] }))).toBe(true);
  });
  it("lần chạy đầu (bảng trống) ghi nhận thầm; nguồn lỗi không làm hỏng nguồn kia", async () => {
    db.inserted = [];
    db.count = 0;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const result = await runAlertDetection(
      { records: async () => [record()] as never, continents: async () => new Map(), competitions: async () => Promise.reject(new Error("down")) },
      NOW
    );
    expect(result.silent).toBe(true);
    expect(db.inserted).toHaveLength(1);
    expect(db.inserted[0]!.silent).toBe(true);
    warn.mockRestore();
  });
});

describe("gửi thông báo đẩy", () => {
  const payload = (tag: string): string => JSON.stringify({ kind: "record", tag, type: "single", eventId: "333", value: 500, personName: "P", wcaId: null, countryIso2: "VN", continentId: "_Asia", competitionId: null, competitionName: "" });
  const sub = (over: Record<string, unknown> = {}) => ({ id: 1, endpoint: "https://fcm.googleapis.com/x", p256dh: "p", auth: "a", tzOffsetMinutes: -420, locale: "vi", prefs: JSON.stringify(DEFAULT_ALERT_PREFS), lastEventId: 0, ...over });
  const event = (id: number, tag = "WR") => ({ id, payload: payload(tag), silent: false, createdAt: NOW - 1000, kind: "record", dedupeKey: `k${id}` });
  const DAYTIME = Date.UTC(2026, 11, 6, 5, 0); // 12:00 giờ Việt Nam

  it("gửi từng tin khi ít, gộp bản tóm tắt khi nhiều, rồi dời con trỏ", async () => {
    db.cursor = {};
    db.subscriptions = [sub()];
    db.events = [event(1), event(2)];
    const send = vi.fn(async () => undefined);
    await runAlertDelivery(send, DAYTIME);
    expect(send).toHaveBeenCalledTimes(2);
    expect(db.cursor[1]).toBe(2);
    send.mockClear();
    db.cursor = {};
    db.events = [event(1), event(2), event(3), event(4)].map(item => ({ ...item, createdAt: DAYTIME - 1000 }));
    await runAlertDelivery(send, DAYTIME);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![0]).toMatchObject({ tag: "wca-alert-digest" });
  });
  it("giờ yên tĩnh giữ nguyên con trỏ; thiết bị hết hạn (410) bị xoá", async () => {
    db.cursor = {};
    db.removed = [];
    db.subscriptions = [sub()];
    db.events = [event(1)];
    const send = vi.fn(async () => undefined);
    await runAlertDelivery(send, Date.UTC(2026, 11, 6, 17, 0)); // 00:00 giờ Việt Nam
    expect(send).not.toHaveBeenCalled();
    expect(db.cursor[1]).toBeUndefined();
    const gone = vi.fn(async () => Promise.reject(Object.assign(new Error("x"), { statusCode: 410 })));
    await runAlertDelivery(gone, DAYTIME);
    expect(db.removed).toEqual([1]);
  });
});

describe("đếm ngược giải đã đăng ký", () => {
  const info = (startDate: string) => ({ id: "Comp2026", name: "Comp 2026", countryIso2: "VN", city: "HCM", startDate, endDate: startDate }) as never;
  it("tạo thông báo ở mốc nhỏ nhất còn bao phủ, bỏ qua giải quá xa hoặc đã bắt đầu", async () => {
    const { mineEvents } = await import("./services/wcaAlerts");
    const day = (n: number) => new Date(NOW + n * 86_400_000).toISOString().slice(0, 10);
    const events = mineEvents(new Map([["2020ABCD01", [info(day(5)), info(day(40)), info(day(-1))]]]), NOW);
    expect(events).toHaveLength(1);
    expect(events[0]!.dedupeKey).toBe("comp-mine:2020ABCD01:Comp2026:7");
  });
  it("chỉ gửi cho đúng WCA ID và khi bật", () => {
    const payload: AlertPayload = { kind: "comp-mine", wcaId: "2020ABCD01", daysLeft: 3, competitionId: "C", name: "C", countryIso2: "VN", city: "", startDate: "2026-12-10", endDate: "2026-12-10" };
    expect(alertMatches(payload, sanitizeAlertPrefs({ wcaId: "2020abcd01" }))).toBe(true);
    expect(alertMatches(payload, sanitizeAlertPrefs({}))).toBe(false);
    expect(alertMatches(payload, sanitizeAlertPrefs({ wcaId: "2020ABCD01", competitions: { mine: false } }))).toBe(false);
    expect(alertText(payload, "vi").title).toContain("3 ngày");
  });
  it("runAlertDetection ghi đếm ngược cho WCA ID trong đăng ký push", async () => {
    db.inserted.length = 0;
    db.count = 5;
    db.subscriptions = [{ prefs: JSON.stringify({ wcaId: "2020ABCD01" }) }];
    const start = new Date(NOW + 2 * 86_400_000).toISOString().slice(0, 10);
    await runAlertDetection({ records: async () => [], continents: async () => new Map(), competitions: async () => [], registrations: async () => new Map([["2020ABCD01", [info(start)]]]) }, NOW);
    expect(db.inserted.map(e => e.dedupeKey)).toEqual(["comp-mine:2020ABCD01:Comp2026:3"]);
  });
});
