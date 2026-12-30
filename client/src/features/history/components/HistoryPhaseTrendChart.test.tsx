// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { phaseTrend, type PhaseTrendRow } from "../lib/phaseTrend";
import { HistoryPhaseTrendChart } from "./HistoryPhaseTrendChart";

vi.mock("./lazyPlots", () => ({ PhasePlot: () => null }));
beforeEach(() => { localStorage.clear(); localStorage.setItem("cfop-language", "vi"); });
afterEach(cleanup);
const show=(rows: PhaseTrendRow[])=>render(<LanguageProvider><HistoryPhaseTrendChart rows={rows}/></LanguageProvider>);
const phase=(name:string)=>within(screen.getByRole("button",{name:new RegExp(name)}));

it("describes the actual replay-qualified traces rather than claiming a full 30-solve sample", () => {
  const complete: SolveHistoryEntry = {
    id:"complete",createdAt:1,elapsedMs:1000,inspectionMs:0,input:"R U F",inputKind:"scramble",
    moves:3,penalty:"none",solution:"F' U' R'",moveTimes:[0,500,1000],note:"",tags:[],phaseSplits:[],eventId:"333",source:"smartcube",
  };
  const incomplete={...complete,id:"bad",solution:"R U",moves:2,moveTimes:[0,1000]};
  const rows=phaseTrend([complete,incomplete]);
  expect(rows).toHaveLength(1);
  show(rows);
  expect(screen.getByText(/1 lượt có thể phát lại/)).toBeTruthy();
  expect(phase("PLL").getByText("1/1 mẫu")).toBeTruthy();
});

it("reports a separate phase sample size, counts measured zero, and leaves the missing mean blank", () => {
  const rows:PhaseTrendRow[]=[
    {solve:1,crossRecognition:null,crossExecution:0,f2lRecognition:1,f2lExecution:2,ollRecognition:null,ollExecution:null,pllRecognition:0,pllExecution:1},
    {solve:2,crossRecognition:null,crossExecution:2,f2lRecognition:null,f2lExecution:null,ollRecognition:null,ollExecution:null,pllRecognition:1,pllExecution:2},
  ];
  show(rows);
  expect(phase("Cross").getByText("1.00s")).toBeTruthy();
  expect(phase("Cross").getByText("2/2 mẫu")).toBeTruthy();
  expect(phase("F2L").getByText("3.00s")).toBeTruthy();
  expect(phase("F2L").getByText("1/2 mẫu")).toBeTruthy();
  expect(phase("OLL").getByText("—")).toBeTruthy();
  expect(phase("OLL").getByText("0/2 mẫu")).toBeTruthy();
});
