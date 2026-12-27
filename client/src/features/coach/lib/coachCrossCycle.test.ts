import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { ACCOUNT_OWNER_KEY } from "@/lib/accountData";
import { buildCrossCycleProgress, parseCrossCycle, readCrossCycle, writeCrossCycle, type CrossCycle } from "./coachCrossCycle";
import { crossPracticeKey, normalizeCrossPractice, type CrossPracticeAttempt } from "./coachCrossPractice";

const NOW = 1_800_000_000_000;
const START = NOW - 1_000_000;
const MEASURE = NOW - 300_000;
const cycle: CrossCycle = { id: "cycle", startedAt: START, remeasureAt: MEASURE };
const correct = (id: string, startedAt = START + 10000): CrossPracticeAttempt => ({ id, startedAt, createdAt: startedAt + 3000, elapsedMs: 3000, outcome: "correct" });
const practice = Array.from({length: 10}, (_, i) => correct("drill" + i, START + 10000 + i * 4000));
function solve(id: string, createdAt: number, cross: number, source: SolveHistoryEntry["source"] = "manual"): SolveHistoryEntry {
  const durations = [cross, 5000, 2000, 1000];
  return { id, createdAt, elapsedMs: durations.reduce((a,b) => a+b,0), inspectionMs: 0, input: "R U", inputKind: "scramble", solution: "", moves: 0, note: "", tags: [], penalty: "none", source, eventId: "333",
    phaseSplits: (["Cross","F2L","OLL","PLL"] as const).map((phase,i) => ({phase, elapsedMs: durations[i], markedAtMs: durations.slice(0,i+1).reduce((a,b)=>a+b,0)})) };
}
const before = Array.from({length: 5}, (_, i) => solve("before"+i, START-20000-i*10000, 2000));
const after = Array.from({length: 5}, (_, i) => solve("after"+i, MEASURE+20000+i*10000, 1000));

beforeEach(() => { localStorage.clear(); vi.spyOn(Date, "now").mockReturnValue(NOW); });
afterEach(() => vi.restoreAllMocks());

describe("Cross cycle evidence", () => {
  it("requires certain start and stop chronology, excludes DNF from progress and stale/duplicate/old records", () => {
    const attempts = [...practice.slice(0,9),
      {...correct("old"), startedAt: undefined},
      correct("straddling", START-1000),
      correct("tooLate", MEASURE-1000),
      {...correct("dnf"), outcome: "DNF" as const},
      {...correct("clockChanged"), createdAt: START+50000},
      practice[0],
    ];
    expect(buildCrossCycleProgress(attempts, [...before,...after], [], cycle, NOW)).toMatchObject({
      practiceAttempts: 10, practiceValid: 9, afterValid: 0, phaseComparison: null,
    });
    expect(normalizeCrossPractice([{...correct("legacy"), startedAt: undefined}])).toHaveLength(1);
  });

  it("compares only the real full-solve Cross split from same methods with five samples each; no drill time mixed", () => {
    const result = buildCrossCycleProgress(practice, [...before,...after], [], cycle, NOW);
    expect(result).toMatchObject({ practiceValid:10, afterValid:5, phaseComparison: { method: "manual", beforeMs:2000, afterMs:1000, beforeCount:5, afterCount:5 } });
    const mixed = after.map(item => ({...item, source:"smartcube" as const}));
    expect(buildCrossCycleProgress(practice, [...before,...mixed], [], cycle, NOW)?.phaseComparison).toBeNull();
    const invalid = {...after[0], penalty:"+2" as const};
    expect(buildCrossCycleProgress(practice, [...before,invalid,...after.slice(1)], [], cycle, NOW)).toMatchObject({ afterValid: 5, phaseComparison:null });
  });

  it("does not count practice, video, DNF, unknown sessions, deleted, or straddling normal attempts", () => {
    const bad = [
      {...after[0], id:"practice", tags:["OLL-01"], sessionId:"practice:a"},
      {...after[0], id:"video", source:"video" as const},
      {...after[0], id:"dnf", penalty:"DNF" as const},
      {...after[0], id:"unknown", sessionId:"unknown"},
      {...after[0], id:"deleted", deletedAt:NOW},
      {...after[0], id:"straddles", createdAt:MEASURE+100},
    ];
    expect(buildCrossCycleProgress(practice, [...before,...after.slice(1),...bad], [], cycle, NOW)).toMatchObject({
      afterValid:4, phaseComparison:null,
    });
  });

  it("requires current owner and matching cycle version; no overwrite after a stale-tab state or failed write", () => {
    const guest = crossPracticeKey();
    expect(parseCrossCycle({...cycle, startedAt:NOW+1})).toBeNull();
    expect(writeCrossCycle(guest,null,cycle)).toBe(true);
    expect(writeCrossCycle(guest,null,{...cycle,id:"stale"})).toBe(false);
    localStorage.setItem(ACCOUNT_OWNER_KEY,"23");
    expect(readCrossCycle(guest)).toBeNull();
    expect(writeCrossCycle(guest,cycle,null)).toBe(false);
    const owner = crossPracticeKey();
    vi.spyOn(Storage.prototype,"setItem").mockImplementationOnce(()=>{throw new Error("quota");});
    expect(writeCrossCycle(owner,null,cycle)).toBe(false);
    expect(readCrossCycle(owner)).toBeNull();
    localStorage.removeItem(ACCOUNT_OWNER_KEY);
    expect(readCrossCycle(guest)).toEqual(cycle);
    expect(writeCrossCycle(guest,cycle,null)).toBe(true);
  });
});
