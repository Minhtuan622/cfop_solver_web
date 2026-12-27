import { beforeEach, expect, it } from "vitest";
import { ACCOUNT_OWNER_KEY } from "@/lib/accountData";
import { createCoachTimerPath, readCoachTimerCase, readCoachTimerRequest, clearCoachTimerRequest } from "@/lib/coachTimerLink";
import { drawPractice, loadPracticeCases } from "@/features/timer/lib/practiceScrambles";
import { countCoachExactCasePractice } from "./coachDrillCycle";
import type { SolveHistoryEntry } from "@/lib/solveHistory";

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
it("keeps a requested case bound to a one-use owner-local token", () => {
  expect(createCoachTimerPath("oll", "F2L-04-BL")).toBeNull();
  const path = createCoachTimerPath("f2l", "F2L-04-BL")!;
  const search = path.slice(path.indexOf("?"));
  expect(readCoachTimerRequest(search)).toBe("f2l");
  expect(readCoachTimerCase(search)).toBe("F2L-04-BL");
  localStorage.setItem(ACCOUNT_OWNER_KEY, "7");
  expect(readCoachTimerCase(search)).toBeNull();
  localStorage.removeItem(ACCOUNT_OWNER_KEY);
  clearCoachTimerRequest(search);
  expect(readCoachTimerCase(search)).toBeNull();
});
it("draws only the exact catalog case through repeat attempts and never silently falls back", async () => {
  const cases = await loadPracticeCases("f2l");
  for (const random of [0, 0.3, 0.6, 0.9]) {
    expect(drawPractice("f2l", cases, { exactId: "F2L-04-BL", avoidId: "F2L-04-BL", random: () => random }).caseId).toBe("F2L-04-BL");
  }
  expect(() => drawPractice("f2l", cases, { exactId: "F2L-99" })).toThrow();
});
it("counts genuine matching practice tags only, not other cases, normal solves, video, DNF or deleted evidence as valid", () => {
  const now = Date.now();
  const base: SolveHistoryEntry = { id: "one", createdAt: now-1000, elapsedMs: 2000, inspectionMs: 0,
    penalty: "none", input: "R U", inputKind: "scramble", moves: 0, solution: "", note: "", tags: ["F2L-04-BL"], phaseSplits: [],
    eventId: "333", source: "manual", sessionId: "practice:f2l" };
  const entries: SolveHistoryEntry[] = [base, {...base,id:"dnf",penalty:"DNF"}, {...base,id:"other",tags:["F2L-04"]},
    {...base,id:"normal",sessionId:undefined}, {...base,id:"video",source:"video"}, {...base,id:"deleted",deletedAt:now}];
  expect(countCoachExactCasePractice(entries, [], "f2l", "F2L-04-BL", now)).toEqual({ attempts: 2, valid: 1 });
});
