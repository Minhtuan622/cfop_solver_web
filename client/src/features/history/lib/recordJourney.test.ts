import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { recordJourney } from "./recordJourney";
import { solveHours } from "./solveHours";

let next = 0;
const solve = (elapsedMs: number, extra: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id: `s${next}`, createdAt: 1_000_000 + next++ * 60_000, elapsedMs, inspectionMs: 0, input: "", inputKind: "scramble", moves: 0,
  penalty: "none", solution: "", note: "", tags: [], phaseSplits: [], eventId: "333", ...extra,
});

describe("hành trình kỷ lục", () => {
  it("ghi lại từng lần phá kỷ lục single và ao5 với mức nhanh hơn", () => {
    next = 0;
    const entries = [15000, 14000, 16000, 13000, 15000, 12000, 20000, 11000].map(ms => solve(ms));
    const journey = recordJourney(entries)!;
    expect(journey.single.map(step => step.value)).toEqual([15000, 14000, 13000, 12000, 11000]);
    expect(journey.single.map(step => step.gain)).toEqual([null, 1000, 1000, 1000, 1000]);
    // ao5 đầu: 15,14,16,13,15 -> 14.667; sau đó 14,16,13,15,12 -> 14; 16,13,15,12,20 -> 14.667 (không phá); 13,15,12,20,11 -> 13.333
    expect(journey.ao5.map(step => step.value)).toEqual([14667, 14000, 13333]);
  });

  it("DNF tính là lượt chậm nhất, hai DNF thì ao5 là DNF", () => {
    next = 0;
    const entries = [solve(10000), solve(11000, { penalty: "DNF" }), solve(12000), solve(13000), solve(14000), solve(9000, { penalty: "DNF" })];
    const journey = recordJourney(entries)!;
    expect(journey.single[0].value).toBe(10000);
    expect(journey.ao5.map(step => step.value)).toEqual([13000]);
  });

  it("không tính khi lẫn nhiều loại Rubik", () => {
    next = 0;
    expect(recordJourney([solve(10000), solve(30000, { eventId: "444" })])).toBeNull();
    expect(recordJourney([])).toBeNull();
  });
});

describe("khung giờ luyện", () => {
  it("đếm theo giờ, giờ nhanh nhất cần đủ số lượt", () => {
    const at = (hour: number) => new Date(2026, 11, 21, hour, 10).getTime();
    const entries = [
      ...Array.from({ length: 6 }, () => solve(12000, { createdAt: at(21) })),
      ...Array.from({ length: 5 }, () => solve(10000, { createdAt: at(7) })),
      solve(5000, { createdAt: at(3) }),
    ];
    const hours = solveHours(entries);
    expect(hours.buckets[21].count).toBe(6);
    expect(hours.busiest).toBe(21);
    expect(hours.fastest).toBe(7);
  });
});

describe("nhãn trục hành trình kỷ lục", () => {
  it("giữ nhãn ngắn kể cả khi thời gian rất dài", async () => {
    const { axisSeconds } = await import("../components/RecordJourneyTile");
    expect(axisSeconds(12.345)).toBe("12.3s");
    expect(axisSeconds(254.4)).toBe("254s");
    expect(axisSeconds(5000)).toBe("83m");
  });
});
