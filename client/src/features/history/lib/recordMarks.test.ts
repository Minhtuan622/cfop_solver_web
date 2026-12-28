import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { recordMarks } from "./recordMarks";

const solve = (id: string, createdAt: number, elapsedMs: number, extra: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id, createdAt, elapsedMs, inspectionMs: 0, input: "", inputKind: "scramble", moves: 0, penalty: "none",
  solution: "", note: "", tags: [], phaseSplits: [], eventId: "333", ...extra,
});

describe("recordMarks", () => {
  it("đánh dấu lượt phá kỷ lục single và lượt chốt ao5 kỷ lục, riêng từng loại Rubik", () => {
    const entries = [
      solve("a", 1, 12_000), solve("b", 2, 13_000), solve("c", 3, 11_000), solve("d", 4, 12_500), solve("e", 5, 12_200),
      solve("f", 6, 11_800), solve("g", 7, 11_500, { penalty: "+2" }), solve("h", 8, 10_900),
      solve("oh", 9, 20_000, { eventId: "333oh" }),
    ];
    const marks = recordMarks(entries.reverse());
    expect(marks.get("a")).toEqual(["single"]);
    expect(marks.get("b")).toBeUndefined();
    expect(marks.get("c")).toEqual(["single"]);
    expect(marks.get("e")).toEqual(["ao5"]);
    expect(marks.get("f")).toEqual(["ao5"]);
    expect(marks.get("h")).toEqual(["single"]);
    expect(marks.get("oh")).toEqual(["single"]);
  });

  it("does not add PB ao5/ao12 without a same-stored-session window", () => {
    const entries=Array.from({length:12},(_,i)=>solve("mixed"+i,i,20000-i*100,{sessionId:["a","b","unknown"][i%3]}));
    const marks=recordMarks(entries);
    expect([...marks.values()].flat().filter(mark=>mark!=="single")).toEqual([]);
    expect([...marks.values()].flat().filter(mark=>mark==="single")).toHaveLength(12);
  });

  it("preserves legacy default identity and compares valid per-session records across the event", () => {
    const first=Array.from({length:5},(_,i)=>solve("default"+i,i,i===1?0:12000,{...(i%2?{sessionId:"default"}:{}),penalty:i===1?"DNF":"none"}));
    const second=Array.from({length:5},(_,i)=>solve("named"+i,10+i,i===0?8000:10000,{sessionId:"normal",penalty:i===0?"+2":"none"}));
    const oh=Array.from({length:5},(_,i)=>solve("oh"+i,20+i,20000,{eventId:"333oh"}));
    const marks=recordMarks([...first,...second,...oh]);
    expect(marks.get("default4")).toContain("ao5");
    expect(marks.get("named4")).toContain("ao5");
    expect(marks.get("oh4")).toContain("ao5");
    expect(marks.get("named0")?.includes("ao5")??false).toBe(false);
  });

  it("preserves chronological global Ao12 improvements between sessions, but not equal records", () => {
    const pairs=Array.from({length:12},(_,i)=>[
      solve("a"+i,i*2,i===4?0:15000,{sessionId:"a",penalty:i===4?"DNF":"none"}),
      solve("b"+i,i*2+1,i===0?12000:14000,{sessionId:"b",penalty:i===0?"+2":"none"}),
    ]).flat();
    const equal=Array.from({length:12},(_,i)=>solve("equal"+i,30+i,14009,{sessionId:"missing"}));
    const marks=recordMarks([...pairs,...equal].reverse());
    expect([...marks.entries()].filter(([,value])=>value.includes("ao12")).map(([id])=>id)).toEqual(["a11","b11"]);
  });

  it("uses historical average eligibility for duplicate/tombstone, zero DNF and +2 controls", () => {
    const original=solve("initial",1,12009);
    const removed=solve("removed",2,1000);
    const entries=[
      original,{...original},removed,{...removed,deletedAt:0},
      solve("invalid-zero",3,0),solve("two",4,10009,{penalty:"+2"}),
      solve("three",5,12009),solve("four",6,12009),
      solve("inspection",7,0,{penalty:"DNF"}),solve("second-dnf",8,0,{penalty:"DNF"}),
    ];
    const marks=recordMarks(entries);
    expect([...marks.entries()].filter(([,value])=>value.includes("ao5")).map(([id])=>id)).toEqual(["inspection"]);
    expect(marks.get("second-dnf")?.includes("ao5")??false).toBe(false);
  });

  it("đánh dấu lượt chốt ao12 kỷ lục", () => {
    const entries = Array.from({ length: 14 }, (_, index) => solve(`s${index}`, index, 12_000 - (index >= 12 ? 1_000 : 0)));
    const marks = recordMarks(entries);
    expect(marks.get("s11")).toContain("ao12");
    expect(marks.get("s13")).toContain("ao12");
    expect(marks.get("s10")?.includes("ao12") ?? false).toBe(false);
  });
});
