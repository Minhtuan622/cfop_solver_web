// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { WeakCasesCard } from "./WeakCasesCard";

const ordinary: SolveHistoryEntry = {
  id: "ordinary", createdAt: 1, elapsedMs: 1000, inspectionMs: 0,
  input: "R U", inputKind: "scramble", solution: "U' R'", moves: 2,
  penalty: "none", moveTimes: [100, 900], tags: [], phaseSplits: [], note: "",
  eventId: "333", source: "smartcube",
};
beforeEach(() => { localStorage.clear(); localStorage.setItem("cfop-language", "en"); });
afterEach(cleanup);
it("does not offer weak-case recommendations or count saved video endpoints as analysed solves", async () => {
  const videos = Array.from({ length: 150 }, (_, index) => ({ ...ordinary, source: "video" as const, id: "video" + index, createdAt: index + 2 }));
  const page = render(<LanguageProvider><WeakCasesCard entries={videos}/></LanguageProvider>);
  expect(screen.queryByText("Weak cases to practise")).toBeNull();
  page.rerender(<LanguageProvider><WeakCasesCard entries={[...videos, ordinary]}/></LanguageProvider>);
  expect(await screen.findByText(/No case stands out as slow across 1 analysed solves/)).toBeTruthy();
});
