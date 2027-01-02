import { afterEach, describe, expect, it, vi } from "vitest";
import { ALERT_EVENT_IDS } from "../shared/wcaAlerts";
import { clearWcaMemoryCache, clearWcaRateLimits } from "./services/wca/http";
import { getLiveCompetitionDetail, getLiveFinalRounds, getLiveRoundResults } from "./services/wca/live";
import { mergeRecentRecords, normalizeSiteRecords, siteFinalRounds, siteRoundStatus } from "./services/wca/liveSite";
import { getWcaRecentRecords } from "./services/wca/queries";

const CALLER = "site-test";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const rounds = [
  { id: "fto-r1", state: "locked", total_competitors: 40 },
  { id: "fto-r2", state: "locked", total_competitors: 24 },
  { id: "fto-r3", state: "open", total_competitors: 2, completed_competitors: 2 },
  { id: "333-r1", state: "open", total_competitors: 100, completed_competitors: 12 },
  { id: "333-r2", state: "pending" },
];

const attempts = (values: number[]) => values.map((value, i) => ({ value, attempt_number: i + 1 }));
const finalRound = {
  id: "fto-r3",
  format: "a",
  competitors: [
    { id: 11, name: "Người Nhì", wca_id: null, country_iso2: "VN" },
    { id: 10, name: "Người Nhất", wca_id: "2020NHAT01", country_iso2: "VN" },
  ],
  results: [
    { registration_id: 10, local_pos: 1, global_pos: 1, best: 1156, average: 1513, single_record_tag: "WR", average_record_tag: "AsR", advancing: true, attempts: attempts([1384, 1551, 1156, 1832, 1605]), last_attempt_entered_at: "2027-01-02T12:00:00Z" },
    { registration_id: 11, local_pos: 2, global_pos: 2, best: 1836, average: 2202, advancing: true, attempts: attempts([1836, 2341, 2215, 2567, 2049]) },
  ],
};

const siteRecord = {
  id: 7, record_type: "single", record_tag: "WR", value: 1156, event_id: "fto", competition_id: "HanoiNewYear2027",
  competition_name: "Hanoi New Year 2027", competition_scoretaking_software: "internal", round_wcif_id: "fto-r3", name: "Người Nhất", country_iso2: "VN",
};

const isWcaLive = (url: string) => new URL(url).hostname === "live.worldcubeassociation.org";

function stubWca(software: string) {
  const fetchMock = vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith("/api/v0/competitions/HanoiNewYear2027"))
      return json({ id: "HanoiNewYear2027", name: "Hanoi New Year 2027", start_date: "2027-01-02", end_date: "2027-01-03", country_iso2: "VN", event_ids: ["333", "fto"], scoretaking_software: software });
    if (url.endsWith("/live/rounds")) return json({ rounds });
    if (url.endsWith("/live/rounds/fto-r3")) return json(finalRound);
    if (url.endsWith("/competitions/live/records"))
      return json([siteRecord, { ...siteRecord, id: 8, competition_scoretaking_software: "wca_live" }]);
    if (url.endsWith("/schedule")) return json({}, 500);
    if (isWcaLive(url) && new URL(url).pathname === "/api") return json({ data: { recentRecords: [] } });
    return json({}, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  clearWcaMemoryCache();
  clearWcaRateLimits();
});

describe("giải chấm bằng hệ thống mới của WCA", () => {
  it("lấy vòng và kết quả từ trang WCA, không gọi WCA Live", async () => {
    const fetchMock = stubWca("internal");
    const detail = await getLiveCompetitionDetail("HanoiNewYear2027", CALLER);
    expect(detail.name).toBe("Hanoi New Year 2027");
    expect(detail.rounds.map(round => [round.id, round.eventId, round.number, round.status])).toEqual([
      ["fto-r1", "fto", 1, "done"],
      ["fto-r2", "fto", 2, "done"],
      ["fto-r3", "fto", 3, "done"],
      ["333-r1", "333", 1, "live"],
      ["333-r2", "333", 2, "upcoming"],
    ]);

    const table = await getLiveRoundResults("fto-r3", "fto", CALLER, "HanoiNewYear2027");
    expect(table).toMatchObject({ attemptCount: 5, sortBy: "average" });
    expect(table.rows[0]).toMatchObject({ position: 1, name: "Người Nhất", wcaId: "2020NHAT01", best: "11.56", average: "15.13", singleRecord: "WR", advancing: true });
    expect(table.rows[0].attempts.map(attempt => attempt.text)).toEqual(["13.84", "15.51", "11.56", "18.32", "16.05"]);
    expect(table.rows[1].wcaId).toBeUndefined();
    expect(fetchMock.mock.calls.some(([url]) => isWcaLive(String(url)))).toBe(false);
  });

  it("biết vòng cuối nào đã đủ kết quả để chấm podium", async () => {
    stubWca("internal");
    await expect(getLiveFinalRounds("HanoiNewYear2027", CALLER)).resolves.toEqual([
      { eventId: "fto", roundId: "fto-r3", finished: true },
      { eventId: "333", roundId: "333-r2", finished: false },
    ]);
    expect(siteFinalRounds([{ id: "222-r1", state: "open", total_competitors: 5, completed_competitors: 4 }])[0].finished).toBe(false);
  });

  it("giải dùng WCA Live thì vẫn đi đường cũ", async () => {
    const fetchMock = stubWca("wca_live");
    await expect(getLiveCompetitionDetail("HanoiNewYear2027", CALLER)).rejects.toMatchObject({ kind: "NOT_FOUND" });
    expect(fetchMock.mock.calls.some(([url]) => isWcaLive(String(url)) && new URL(String(url)).pathname.startsWith("/link/"))).toBe(true);
  });

  it("vòng đã mở theo dõi giờ thi", () => {
    const slot = { start: "2027-01-02T02:30:00Z", end: "2027-01-02T03:20:00Z" };
    const open = { state: "open", total_competitors: 10, completed_competitors: 0 };
    expect(siteRoundStatus(open, slot, Date.parse("2027-01-02T01:00:00Z"))).toBe("upcoming");
    expect(siteRoundStatus(open, slot, Date.parse("2027-01-02T03:00:00Z"))).toBe("live");
    expect(siteRoundStatus(open, slot, Date.parse("2027-01-02T09:00:00Z"))).toBe("done");
  });

  it("kỷ lục của hệ thống mới có giờ nhập và WCA ID lấy từ vòng, không trùng với WCA Live", async () => {
    stubWca("internal");
    await expect(getWcaRecentRecords(CALLER)).resolves.toEqual([
      expect.objectContaining({ tag: "WR", eventId: "fto", attemptResult: 1156, wcaId: "2020NHAT01", enteredAt: "2027-01-02T12:00:00Z", competitionId: "HanoiNewYear2027" }),
    ]);
  });

  it("gộp kỷ lục châu lục thành CR và bỏ kỷ lục cá nhân", () => {
    const rows = normalizeSiteRecords([{ ...siteRecord, record_tag: "AsR" }, { ...siteRecord, record_tag: "PR" }]);
    expect(rows.map(row => row.tag)).toEqual(["CR"]);
    const old = { ...rows[0], id: "old", enteredAt: "2027-01-01T00:00:00Z" };
    expect(mergeRecentRecords([old], rows).map(row => row.id)).toEqual(["old", rows[0].id]);
  });

  it("FTO nằm trong danh sách nội dung của thông báo", () => {
    expect(ALERT_EVENT_IDS).toContain("fto");
  });
});
