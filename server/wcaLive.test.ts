import { describe, expect, it } from "vitest";
import { formatCentiseconds, formatLiveResult, formatMultiBld, trimmedAttemptIndexes } from "../shared/wcaLive";
import { normalizeLiveCompetition, normalizeLiveResults } from "./services/wca/live";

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

  it("builds sorted rows with the strongest record tag", () => {
    const rows = normalizeLiveResults("333", [
      { ranking: 2, person: { name: "B" }, average: 735, attempts: [{ result: 705 }, { result: -1 }], recordTags: { single: null, average: null } },
      { ranking: 1, person: { name: "A" }, average: 714, attempts: [{ result: 682 }], recordTags: { single: "CR", average: "NR" } },
      { ranking: 3, person: null },
    ]);
    expect(rows.map(r => r.name)).toEqual(["A", "B"]);
    expect(rows[0]).toMatchObject({ average: "7.14", record: "CR" });
    expect(rows[0].attempts.map(a => a.text)).toEqual(["6.82", null, null, null, null]);
    expect(rows[1].attempts.slice(0, 2).map(a => a.text)).toEqual(["7.05", "DNF"]);
    expect(rows[1].attempts.every(a => a.mark === null)).toBe(true);
  });

  it("marks best and worst attempts of a full average of 5", () => {
    const [row] = normalizeLiveResults("333", [
      { ranking: 1, person: { name: "A", country: { iso2: "VN" } }, average: 735, attempts: [705, 733, 790, -1, 751].map(result => ({ result })) },
    ]);
    expect(row.countryIso2).toBe("VN");
    expect(row.attempts.map(a => a.mark)).toEqual(["best", null, null, "worst", null]);
  });
});
