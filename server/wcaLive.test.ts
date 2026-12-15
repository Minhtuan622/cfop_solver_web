import { describe, expect, it, vi } from "vitest";
import { formatCentiseconds, formatLiveResult, formatMultiBld, trimmedAttemptIndexes } from "../shared/wcaLive";
import { liveRoundStatus, normalizeLiveCompetition, normalizeLiveResults, roundSlotsFromActivities } from "./services/wca/live";

describe("wca live formatting", () => {
  it("formats centiseconds, DNF and skipped attempts", () => {
    expect(formatCentiseconds(714)).toBe("7.14");
    expect(formatCentiseconds(6234)).toBe("1:02.34");
    expect(formatCentiseconds(-1)).toBe("DNF");
    expect(formatCentiseconds(0)).toBeNull();
  });

  it("formats FMC as moves for singles and decimals for averages", () => {
    expect(formatLiveResult("333fm", 28, "single")).toBe("28");
    expect(formatLiveResult("333fm", 2567, "average")).toBe("25.67");
  });

  it("decodes multi-blind", () => {
    // 9/10 in 52:40 -> difference 8, seconds 3160, missed 1
    expect(formatMultiBld(910_316_001)).toBe("9/10 52:40");
  });
});

describe("trimmed attempts", () => {
  it("needs all five attempts", () => {
    expect(trimmedAttemptIndexes([700, 800, 900])).toBeNull();
    expect(trimmedAttemptIndexes([700, 800, 0, 900, 650])).toBeNull();
  });

  it("treats DNF as worst and keeps distinct indexes on ties", () => {
    expect(trimmedAttemptIndexes([700, -1, 650, -2, 800])).toEqual({ best: 2, worst: 1 });
    expect(trimmedAttemptIndexes([700, 700, 700, 700, 700])).toEqual({ best: 0, worst: 4 });
  });
});

describe("wca live normalisation", () => {
  it("keeps rounds with status and drops entries without ids", () => {
    const detail = normalizeLiveCompetition(
      {
        wcaId: "HanoiOpen2026",
        name: "Hanoi Open 2026",
        competitionEvents: [
          { event: { id: "333", name: "3x3x3 Cube" }, rounds: [{ id: "1", number: 1, finished: true }, { id: "2", number: 2, active: true }] },
          { event: { id: "222", name: "2x2x2 Cube" }, rounds: [{ number: 1 }] },
        ],
      },
      "fallback"
    );
    expect(detail.id).toBe("HanoiOpen2026");
    expect(detail.rounds.map(r => [r.id, r.status])).toEqual([["1", "done"], ["2", "live"]]);
  });

  it("orders rounds by schedule start and keeps unscheduled rounds last", () => {
    const slots = roundSlotsFromActivities([
      { code: "222-r1", parentId: null, startTime: "2026-12-10T02:00:00Z" },
      { code: "333-r1", parentId: null, startTime: "2026-12-10T03:00:00Z" },
      { code: "333-r1-g1", parentId: 5, startTime: "2026-12-10T01:00:00Z" },
      { code: "333-r2", parentId: null, startTime: "2026-12-10T08:00:00Z" },
    ]);
    const detail = normalizeLiveCompetition(
      {
        competitionEvents: [
          { event: { id: "333" }, rounds: [{ id: "a", number: 1 }, { id: "b", number: 2 }] },
          { event: { id: "pyram" }, rounds: [{ id: "c", number: 1 }] },
          { event: { id: "222" }, rounds: [{ id: "d", number: 1 }] },
        ],
      },
      "x",
      slots,
      "Asia/Ho_Chi_Minh"
    );
    expect(detail.rounds.map(r => r.id)).toEqual(["d", "a", "b", "c"]);
    expect(detail.timezone).toBe("Asia/Ho_Chi_Minh");
  });

  it("only marks a round live when WCA Live says active or its scheduled window is running", () => {
    const slot = { start: "2026-12-10T02:00:00Z", end: "2026-12-10T04:00:00Z" };
    const at = (iso: string) => Date.parse(iso);
    // opened days ago, not finished, no recent entries: must not read as live
    expect(liveRoundStatus({ open: true }, slot, at("2026-12-10T08:00:00Z"))).toBe("done");
    expect(liveRoundStatus({ open: true }, slot, at("2026-12-09T08:00:00Z"))).toBe("upcoming");
    expect(liveRoundStatus({ open: true }, slot, at("2026-12-10T03:00:00Z"))).toBe("live");
    // trễ lịch dưới 90 phút: vòng mở chưa xong vẫn đang chạy
    expect(liveRoundStatus({ open: true }, slot, at("2026-12-10T05:00:00Z"))).toBe("live");
    expect(liveRoundStatus({ open: true }, slot, at("2026-12-10T05:31:00Z"))).toBe("done");
    expect(liveRoundStatus({ open: true }, undefined, at("2026-12-10T03:00:00Z"))).toBe("upcoming");
    expect(liveRoundStatus({ open: true, active: true }, undefined)).toBe("live");
    expect(liveRoundStatus({ open: true, finished: true }, slot)).toBe("done");
    expect(liveRoundStatus({}, slot)).toBe("upcoming");
  });

  it("keeps single and average record tags, advancing flags, and puts unranked people last", () => {
    const rows = normalizeLiveResults("333", [
      { ranking: null, person: { name: "Z" }, attempts: [] },
      { ranking: 2, advancingQuestionable: true, person: { name: "B" }, average: 735, attempts: [{ result: 705 }, { result: -1 }] },
      { ranking: 1, advancing: true, person: { name: "A" }, average: 714, attempts: [{ result: 682 }], singleRecordTag: "CR", averageRecordTag: "NR" },
      { ranking: 3, person: null },
    ]);
    expect(rows.map(r => r.name)).toEqual(["A", "B", "Z"]);
    expect(rows[0]).toMatchObject({ average: "7.14", singleRecord: "CR", averageRecord: "NR", advancing: true });
    expect(rows[1]).toMatchObject({ advancing: false, advancingQuestionable: true, singleRecord: null });
    expect(rows[2].position).toBeNull();
    expect(rows[0].attempts.map(a => a.text)).toEqual(["6.82", null, null, null, null]);
    expect(rows[1].attempts.slice(0, 2).map(a => a.text)).toEqual(["7.05", "DNF"]);
    expect(rows[1].attempts.every(a => a.mark === null)).toBe(true);
  });

  it("pads to the round format and never marks a mean of 3", () => {
    const [row] = normalizeLiveResults("666", [
      { ranking: 1, person: { name: "A" }, attempts: [9000, 9500, 8800].map(result => ({ result })) },
    ], 3);
    expect(row.attempts).toHaveLength(3);
    expect(row.attempts.every(a => a.mark === null)).toBe(true);
  });

  it("marks best and worst attempts of a full average of 5", () => {
    const [row] = normalizeLiveResults("333", [
      { ranking: 1, person: { name: "A", country: { iso2: "VN" } }, average: 735, attempts: [705, 733, 790, -1, 751].map(result => ({ result })) },
    ]);
    expect(row.countryIso2).toBe("VN");
    expect(row.attempts.map(a => a.mark)).toEqual(["best", null, null, "worst", null]);
  });
});

describe("WCA Live competition id lookup", () => {
  it("reads the numeric id from the /link redirect", async () => {
    const { resolveWcaLiveCompetitionId, clearWcaMemoryCache, clearWcaRateLimits } = await import("./services/wca/http");
    clearWcaMemoryCache();
    clearWcaRateLimits();
    const fetchMock = vi.fn(async () => new Response(null, { status: 302, headers: { location: "/competitions/9876" } }));
    vi.stubGlobal("fetch", fetchMock);
    try {
      await expect(resolveWcaLiveCompetitionId("HanoiOpen2026", 1000, "test")).resolves.toBe("9876");
      expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/link/competitions/HanoiOpen2026");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
