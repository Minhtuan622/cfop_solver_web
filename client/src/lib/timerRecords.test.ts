import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "./solveHistory";
import { detectPersonalRecords, metricEvidence } from "./timerRecords";

function solve(id: string, elapsedMs: number, penalty: SolveHistoryEntry["penalty"] = "none"): SolveHistoryEntry {
  return { id, createdAt: Number(id.replaceAll(/\D/g, "")) || 1, elapsedMs, inspectionMs: 0, input: "R U R' U'", inputKind: "scramble", moves: 0, penalty, solution: "", note: "", tags: [], phaseSplits: [] };
}

function multiBlind(id: string, attempted: number, solved: number, elapsedMs: number): SolveHistoryEntry {
  return { ...solve(id, elapsedMs), eventId: "333mbf", multiBlind: { attempted, solved } };
}

describe("detectPersonalRecords", () => {
  it("marks a faster valid single as a PB", () => {
    expect(detectPersonalRecords([solve("old", 15_000)], solve("new", 12_000))).toEqual([{ key: "single", value: 12_000 }]);
  });

  it("marks a new Ao5 only when the completed window beats the earlier best", () => {
    const previous = [solve("s1", 20_000), solve("s2", 21_000), solve("s3", 22_000), solve("s4", 23_000), solve("s5", 24_000)];
    expect(detectPersonalRecords(previous, solve("candidate", 19_000))).toEqual(expect.arrayContaining([{ key: "ao5", value: 21_000 }]));
  });

  it("never awards a record to a DNF", () => {
    expect(detectPersonalRecords([solve("old", 15_000)], solve("dnf", 8_000, "DNF"))).toEqual([]);
  });

  it("maps PB and Ao5 drill-downs back to their concrete solve rows", () => {
    const entries = [solve("s1", 13_000), solve("s2", 10_000), solve("s3", 12_000), solve("s4", 14_000), solve("s5", 11_000)];
    expect(metricEvidence(entries, "pb").entries.map((entry) => entry.id)).toEqual(["s2"]);
    expect(metricEvidence(entries, "ao5")).toMatchObject({ value: 12_000, entries: entries });
  });

  it("marks the discarded best and worst solve for valid and one-DNF averages", () => {
    const valid = [solve("a", 13_000), solve("b", 10_000), solve("c", 12_000), solve("d", 14_000), solve("e", 11_000)];
    const withDnf = [solve("a", 13_000), solve("b", 10_000), solve("c", 12_000), solve("d", 14_000), solve("dnf", 0, "DNF")];
    expect(metricEvidence(valid, "ao5").exclusions).toEqual({ b: "best", d: "worst" });
    expect(metricEvidence(withDnf, "ao5").exclusions).toEqual({ b: "best", dnf: "worst" });
  });

  it("ranks Multi-BLD PB by score, then time, then unsolved cubes", () => {
    const previous = [multiBlind("old", 4, 3, 40_000)];
    const candidate = multiBlind("new", 6, 4, 30_000);
    expect(detectPersonalRecords(previous, candidate)).toEqual([{ key: "single", value: 2 }]);
    expect(metricEvidence([...previous, candidate], "pb")).toMatchObject({ value: 2, entries: [candidate] });
  });
});

describe("slidingAverages khớp cách tính từng cửa sổ", () => {
  it("cho cùng kết quả với rollingAverage trên dữ liệu ngẫu nhiên có DNF", async () => {
    const { slidingAverages, rollingAverage } = await import("./timerRecords");
    let seed = 7;
    const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const values = Array.from({ length: 400 }, () => (random() < 0.08 ? null : 8_000 + Math.floor(random() * 9_000)));
    const asEntries = values.map((value, index) => ({
      id: `r${index}`, createdAt: index, elapsedMs: value ?? 10_000, inspectionMs: 0, input: "", inputKind: "scramble" as const,
      moves: 0, penalty: value === null ? ("DNF" as const) : ("none" as const), solution: "", note: "", tags: [], phaseSplits: [],
    }));
    for (const size of [3, 5, 12, 50, 100]) {
      const fast = slidingAverages(values, size);
      expect(fast).toHaveLength(values.length - size + 1);
      fast.forEach((value, start) => expect(value).toBe(rollingAverage(asEntries.slice(start, start + size))));
    }
    expect(slidingAverages(values, 401)).toEqual([]);
  });
});

describe("metricEvidence mo3", () => {
  it("lấy trung bình đủ ba lượt gần nhất, có DNF thì Mo3 là DNF", () => {
    const entries = [solve("s3", 60_000), solve("s2", 61_000, "+2"), solve("s1", 69_000), solve("s0", 1_000)];
    expect(metricEvidence(entries, "mo3").value).toBe(64_000);
    expect(metricEvidence(entries, "mo3").entries.map(entry => entry.id)).toEqual(["s3", "s2", "s1"]);
    expect(metricEvidence([solve("a", 1_000, "DNF"), solve("b", 2_000), solve("c", 3_000)], "mo3").value).toBeNull();
    expect(metricEvidence([solve("a", 1_000), solve("b", 2_000)], "mo3").value).toBeUndefined();
  });
});

describe("kỷ lục trung bình sau khi làm tròn kiểu WCA", () => {
  it("bằng nhau tới phần trăm giây thì không báo PB mới", () => {
    // Cửa sổ cũ: 10.00 10.00 10.00; cửa sổ mới chỉ hơn vài phần nghìn giây, ghi lại vẫn là 10.00.
    const previous = [9000, 10_009, 10_009, 10_009, 12_000].map((ms, index) => solve(`p${index}`, ms));
    const records = detectPersonalRecords(previous, solve("new", 10_001));
    expect(records.map(record => record.key)).not.toContain("ao5");
  });
});
