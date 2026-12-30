// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CFOP_CLOUD_APPLIED_EVENT } from "@/lib/cloudSyncSignal";
import { readCoachTimerRequest } from "@/lib/coachTimerLink";
import { crossPracticeKey, readCrossPractice } from "@/features/coach/lib/coachCrossPractice";
import { readCrossCycle } from "@/features/coach/lib/coachCrossCycle";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import Coach from "./Coach";

vi.mock("@/lib/timerEvents", async importOriginal => ({
  ...(await importOriginal<typeof import("@/lib/timerEvents")>()),
  generateTimerScramble: async () => "R U F' D2 L B2",
}));
const base = 1_800_000_000_000;
let now = base;
let clock = 100;
const DAY=86400000;
const mount=()=>render(<LanguageProvider><Coach/></LanguageProvider>);
const drill=()=>within(screen.getByRole("region",{name:"Luyện Cross riêng"}));
const cycle=()=>within(screen.getByRole("region",{name:"Theo dõi vòng luyện Cross"}));
const clickDrill=(name:string)=>fireEvent.click(drill().getByRole("button",{name}));
const clickCycle=(name:string)=>fireEvent.click(cycle().getByRole("button",{name}));
function full(id:string, createdAt:number, cross:number):SolveHistoryEntry {
  const durations=[cross,5000,2000,1000];
  return {id,createdAt,elapsedMs:durations.reduce((a,b)=>a+b,0),inspectionMs:0, input:"R U",inputKind:"scramble",solution:"",moves:0,note:"",tags:[],penalty:"none",source:"manual",eventId:"333",
    phaseSplits:(["Cross","F2L","OLL","PLL"] as const).map((phase,i)=>({phase,elapsedMs:durations[i],markedAtMs:durations.slice(0,i+1).reduce((a,b)=>a+b,0)}))};
}
beforeEach(()=>{
  localStorage.clear(); sessionStorage.clear(); localStorage.setItem("cfop-language","vi");
  now=base; clock=100;
  vi.spyOn(Date,"now").mockImplementation(()=>now);
  vi.spyOn(performance,"now").mockImplementation(()=>clock);
  vi.spyOn(document,"hidden","get").mockReturnValue(false);
  window.history.replaceState(null,"","/coach");
});
afterEach(()=>{cleanup();vi.restoreAllMocks();window.history.replaceState(null,"","/");});
describe("Cross cycle through Coach and remeasurement request",()=>{
  it("counts ten actual timed confirmations, requests normal 3×3 and displays only comparable full-phase data",async()=>{
    const baseline = [
      ...Array.from({ length: 5 }, (_, i) => full("before" + i, base - DAY - i * 10000, 2000)),
      ...Array.from({ length: 5 }, (_, i) => ({ ...full("smartBefore" + i, base - DAY - i * 10000, 1000), source: "smartcube" as const })),
    ];
    localStorage.setItem("cfop-solve-history-v1",JSON.stringify(baseline));
    let view=mount();
    clickCycle("Bắt đầu theo dõi Cross");
    expect(cycle().getByText(/0\/10 lượt Cross đúng/)).toBeTruthy();
    clickDrill("Mở bài luyện Cross");
    for(let i=0;i<10;i++){
      await drill().findByRole("button",{name:"Bắt đầu Cross"});
      now+=1000;
      clickDrill("Bắt đầu Cross"); now+=3000;clock+=3000; clickDrill("Dừng Cross");
      expect(readCrossPractice(crossPracticeKey())).toHaveLength(i);
      clickDrill("Lưu Cross đúng");
      if(i<9)clickDrill("Đề trộn mới");
    }
    expect(cycle().getByText(/10\/10 lượt Cross đúng · 10 lượt đã ghi/)).toBeTruthy();
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(JSON.stringify(baseline));
    now+=1000;
    clickCycle("Bắt đầu đo lại Cross");
    expect(readCoachTimerRequest(window.location.search)).toBe("remeasure");
    const remeasureAt=readCrossCycle(crossPracticeKey())?.remeasureAt;
    expect(remeasureAt).toBe(now);
    view.unmount();
    window.history.replaceState(null,"","/coach");
    now+=100000;
    const after = [
      ...Array.from({ length: 5 }, (_, i) => full("after" + i, now - i * 10000, 1000)),
      ...Array.from({ length: 5 }, (_, i) => ({ ...full("smartAfter" + i, now - i * 10000, 2000), source: "smartcube" as const })),
    ];
    localStorage.setItem("cfop-solve-history-v1",JSON.stringify([...baseline,...after]));
    view=mount();
    await act(async()=>window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT)));
    expect(cycle().getByText(/Cross \(ghi mốc thủ công\): trước 00:02.00 \(5 lượt\), sau 00:01.00 \(5 lượt\)/)).toBeTruthy();
    expect(cycle().getByText(/Cross \(Smart Cube\): trước 00:01.00 \(5 lượt\), sau 00:02.00 \(5 lượt\)/)).toBeTruthy();
    expect(cycle().getByText(/không chứng minh bài luyện gây cải thiện/)).toBeTruthy();
    clickCycle("Kết thúc theo dõi Cross");
    expect(readCrossCycle(crossPracticeKey())).toBeNull();
    expect(readCrossPractice(crossPracticeKey())).toHaveLength(10);
    expect(JSON.parse(localStorage.getItem("cfop-solve-history-v1")!)).toHaveLength(20);
  });
});
