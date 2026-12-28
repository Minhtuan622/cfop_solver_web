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
    expect(journey.ao5.map(step => step.value)).toEqual([14670, 14000, 13330]);
  });

  it("DNF tính là lượt chậm nhất, hai DNF thì ao5 là DNF", () => {
    next = 0;
    const entries = [solve(10000), solve(11000, { penalty: "DNF" }), solve(12000), solve(13000), solve(14000), solve(9000, { penalty: "DNF" })];
    const journey = recordJourney(entries)!;
    expect(journey.single[0].value).toBe(10000);
    expect(journey.ao5.map(step => step.value)).toEqual([13000]);
  });

  it("does not create phantom records from sub-centisecond differences; +2 and Ao5 match WCA", () => {
    next = 0;
    const entries = [
      solve(10009), solve(8008, { penalty: "+2" }), solve(10007), solve(10006),
      solve(10005), solve(10004), solve(9999),
    ];
    const journey = recordJourney(entries)!;
    expect(journey.single.map(step => step.value)).toEqual([10000, 9990]);
    expect(journey.single.map(step => step.gain)).toEqual([null, 10]);
    expect(journey.ao5.map(step => step.value)).toEqual([10000]);
  });

  it("counts inspection DNF in Ao5 windows but excludes corrupt, future and tombstoned observations", () => {
    next = 0;
    const first = solve(12009);
    const removed = solve(1000);
    const entries = [
      first, { ...first },
      removed, { ...removed, deletedAt: 0 },
      solve(0), solve(1), solve(-1), solve(Number.NaN),
      solve(1000, { createdAt: 99_999_999 }),
      solve(12009), solve(12009), solve(12009), solve(0, { penalty: "DNF" }),
      solve(0, { penalty: "DNF" }),
    ];
    const journey = recordJourney(entries, 5_000_000)!;
    expect(journey.single.map(step => step.value)).toEqual([12000]);
    expect(journey.ao5.map(step => step.value)).toEqual([12000]);
  });

  it("never creates an Ao5 from interleaved attempts in distinct stored sessions", () => {
    const entries=Array.from({length:6},(_,i)=>solve(20000-i*1000,{sessionId:i%2?"regular":"missing-session"}));
    expect(recordJourney(entries)?.ao5).toEqual([]);
    expect(recordJourney(entries)?.single.map(step=>step.value)).toEqual([20000,19000,18000,17000,16000,15000]);
  });

  it("compares genuine same-session WCA windows globally while retaining default legacy identity", () => {
    const first=Array.from({length:5},(_,i)=>solve(i===1?0:12000,{...(i%2?{sessionId:"default"}:{}),penalty:i===1?"DNF":"none"}));
    const second=Array.from({length:5},(_,i)=>solve(i===0?8000:10000,{sessionId:"regular",penalty:i===0?"+2":"none"}));
    const slower=solve(11000,{sessionId:"regular"});
    expect(recordJourney([...first,...second,slower])?.ao5.map(step=>step.value)).toEqual([12000,10000]);
    expect(recordJourney([...first.slice(0,4),...second.slice(0,4)])?.ao5).toEqual([]);
  });

  it("does not interpret legacy FMC or multi-blind records missing modern metadata as time records", () => {
    expect(recordJourney([solve(10_000, { eventId: "333fm" })])).toBeNull();
    expect(recordJourney([solve(10_000, { eventId: "333mbf" })])).toBeNull();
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
    const hours = solveHours(entries, new Date(2026, 11, 22).getTime());
    expect(hours.buckets[21].count).toBe(6);
    expect(hours.busiest).toBe(21);
    expect(hours.fastest).toBe(7);
  });
});

describe("nhãn trục hành trình kỷ lục", () => {
  it("giữ nhãn ngắn kể cả khi thời gian rất dài", async () => {
    const { axisSeconds } = await import("./recordAxis");
    expect(axisSeconds(12.345)).toBe("12.3s");
    expect(axisSeconds(254.4)).toBe("254s");
    expect(axisSeconds(5000)).toBe("83m");
  });
});
