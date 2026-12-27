import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { averagesAt, averagesByEntry } from "./averagesAt";

const solve = (id: string, createdAt: number, elapsedMs: number, extra: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id, createdAt, elapsedMs, inspectionMs: 0, input: "", inputKind: "scramble", moves: 0, penalty: "none",
  solution: "", note: "", tags: [], phaseSplits: [], eventId: "333", ...extra,
});

describe("averagesAt", () => {
  it("tính ao5 kết thúc ở lượt đã chọn, bỏ lượt khác loại Rubik", () => {
    const entries = [
      solve("a", 1, 10_000), solve("b", 2, 11_000), solve("oh", 3, 30_000, { eventId: "333oh" }),
      solve("c", 4, 12_000), solve("d", 5, 13_000), solve("e", 6, 14_000), solve("f", 7, 9_000),
    ].reverse();
    expect(averagesAt(entries, entries.find(entry => entry.id === "e")!)).toEqual({ ao5: 12_000, ao12: undefined });
    expect(averagesAt(entries, entries.find(entry => entry.id === "f")!)?.ao5).toBe(12_000);
    expect(averagesAt(entries, entries.find(entry => entry.id === "d")!)?.ao5).toBeUndefined();
  });

  it("never mixes default, named, practice, or unknown stored sessions in historical windows", () => {
    const entries = Array.from({ length: 12 }, (_, index) => [
      solve(`normal-${index}`, index * 4, 15009, index % 2 ? { sessionId: "default" } : {}),
      solve(`practice-${index}`, index * 4 + 1, 1000, { sessionId: "practice:oll" }),
      solve(`named-${index}`, index * 4 + 2, 30000, { sessionId: "regular" }),
      solve(`orphan-${index}`, index * 4 + 3, 2000, { sessionId: "missing-on-this-device" }),
    ]).flat().reverse();
    const bulk = averagesByEntry(entries);
    const at = (id: string) => averagesAt(entries, entries.find(row => row.id === id)!);
    expect(at("normal-3")).toEqual({ ao5: undefined, ao12: undefined });
    expect(at("normal-4")).toEqual({ ao5: 15000, ao12: undefined });
    expect(at("normal-11")).toEqual({ ao5: 15000, ao12: 15000 });
    expect(at("practice-11")).toEqual({ ao5: 1000, ao12: 1000 });
    expect(at("named-11")).toEqual({ ao5: 30000, ao12: 30000 });
    expect(at("orphan-11")).toEqual({ ao5: 2000, ao12: 2000 });
    for (const entry of entries) expect(bulk.get(entry.id)).toEqual(at(entry.id));
  });

  it("counts inspection DNF and +2 within a session, but never deleted/duplicate/malformed attempts", () => {
    const duplicate = solve("duplicate", 1, 12009);
    const deleted = solve("deleted", 2, 1000);
    const invalid = solve("invalid", 3, 0);
    const entries = [
      duplicate, { ...duplicate },
      deleted, { ...deleted, deletedAt: 0 },
      invalid,
      solve("a", 4, 10009, { penalty: "+2" }),
      solve("b", 5, 12009),
      solve("c", 6, 12009),
      solve("inspection", 7, 0, { penalty: "DNF" }),
      solve("another-dnf", 8, 0, { penalty: "DNF" }),
    ];
    const bulk = averagesByEntry(entries);
    expect(bulk.get("c")).toEqual({ ao5: undefined, ao12: undefined });
    expect(bulk.get("inspection")).toEqual({ ao5: 12000, ao12: undefined });
    expect(bulk.get("another-dnf")).toEqual({ ao5: null, ao12: undefined });
    expect(averagesAt(entries, entries.find(row => row.id === "inspection")!)).toEqual(bulk.get("inspection"));
    expect(averagesAt(entries, deleted)).toBeNull();
    expect(bulk.has("deleted")).toBe(false);
    expect(bulk.has("invalid")).toBe(false);
  });

  it("không tính cho FMC", () => {
    const fmc = solve("x", 1, 30, { fmc: { timeUsedMs: 0, notes: "" } });
    expect(averagesAt([fmc], fmc)).toBeNull();
    for (const eventId of ["333fm", "333mbf"] as const) {
      const legacy = solve(eventId, 1, 30000, { eventId });
      expect(averagesAt([legacy], legacy)).toBeNull();
      expect(averagesByEntry([legacy]).size).toBe(0);
    }
  });
});
