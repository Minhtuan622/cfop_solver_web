import {act,cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {LanguageProvider} from "@/contexts/LanguageContext";
import {F2L_4WAY_CASES} from "@/features/cfop/lib/cfopCatalogData";
import {drawPractice} from "@/features/timer/lib/practiceScrambles";
import {coachDrillStorageKey,readCoachDrill,writeCoachDrill} from "@/features/coach/lib/coachDrillPreference";
import {buildCoachDrillProgress} from "@/features/coach/lib/coachDrillCycle";
import {CFOP_CLOUD_SYNC_EVENT} from "@/lib/cloudSyncSignal";
import {importSolveHistory,readSolveHistory,deleteSolveHistory,updateSolveHistory,type SolveHistoryEntry} from "@/lib/solveHistory";
import {restoreSessions,readStoredSessions,type SolveSession} from "@/lib/solveSessions";
import Coach from "./Coach";

const NOW=Date.UTC(2026,11,27,12),START=NOW-120000;
let now=NOW;
const draw=drawPractice("f2l",F2L_4WAY_CASES,{exactId:"F2L-01",random:()=>0});
const originalCycle={phase:"f2l" as const, startedAt:START, remeasureAt:null};
const sessions:SolveSession[]=[{id:"practice:drill",name:"F2L",kind:"practice",eventId:"333",createdAt:START-1000}];
function normal(id:string,createdAt:number):SolveHistoryEntry{
  return {id,createdAt,elapsedMs:10000,inspectionMs:0,input:"R U",inputKind:"scramble",source:"manual",eventId:"333",penalty:"none",
    moves:0,solution:"",note:"",tags:[],phaseSplits:[
      {phase:"Cross",elapsedMs:1000,markedAtMs:1000},{phase:"F2L",elapsedMs:7000,markedAtMs:8000},
      {phase:"OLL",elapsedMs:1000,markedAtMs:9000},{phase:"PLL",elapsedMs:1000,markedAtMs:10000},
    ]};
}
function seed(){
  const before=Array.from({length:5},(_,i)=>normal("baseline"+i,START-86400000-i*1000));
  const practice=Array.from({length:10},(_,i)=>({...normal("p"+i,START+20000+i*4000),elapsedMs:2000,phaseSplits:[],input:draw.scramble,
    tags:[draw.caseId],sessionId:"practice:drill",penalty:i===0?"+2" as const:"none" as const}));
  const dnf={...practice[1],id:"inspection-dnf",elapsedMs:0,penalty:"DNF" as const};
  importSolveHistory({entries:[...before,...practice,dnf],sessions});restoreSessions(sessions);
  expect(writeCoachDrill(coachDrillStorageKey(),originalCycle)).toBe(true);
  expect(buildCoachDrillProgress(readSolveHistory(),readStoredSessions(),originalCycle,now)).toMatchObject({practiceAttempts:11,practiceValid:10});
}
const ready=()=>screen.getByRole("button",{name:"Bắt đầu đo lại"});
const mount=()=>render(<LanguageProvider><Coach/></LanguageProvider>);
// Another tab can persist history before its asynchronous storage event has
// been handled here. Use the real write APIs and delay only the same-document
// notification that would not yet exist in that receiving tab.
function externalWrite(write:()=>void){
  const dispatch=window.dispatchEvent;
  const delayed=vi.spyOn(window,"dispatchEvent").mockImplementation(function(this:Window,event:Event){
    return event.type===CFOP_CLOUD_SYNC_EVENT ? true : dispatch.call(this,event);
  });
  try{write();}finally{delayed.mockRestore();}
}
beforeEach(()=>{
  localStorage.clear();sessionStorage.clear();localStorage.setItem("cfop-language","vi");
  window.history.replaceState(null,"","/coach");
  now=NOW;vi.spyOn(Date,"now").mockImplementation(()=>now);
});
afterEach(()=>{cleanup();vi.restoreAllMocks();window.history.replaceState(null,"","/");});
describe("Coach remeasure action uses current persisted cycle and drill evidence",()=>{
  it("rejects a stale ready button after a drill penalty edit and launches normally after a genuine retry",()=>{
    seed();mount();expect(ready()).toBeTruthy();
    externalWrite(()=>updateSolveHistory("p0",{penalty:"DNF"}));
    expect(ready()).toBeTruthy(); // storage event not processed yet
    const raw=localStorage.getItem("cfop-solve-history-v1");
    now+=1000;fireEvent.click(ready());
    expect.soft(window.location.pathname).toBe("/coach");
    expect.soft(window.location.search).toBe("");
    expect.soft(readCoachDrill()).toEqual(originalCycle);
    expect.soft(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
    expect.soft(screen.queryByText(/Case hợp lệ: 9\/10/)).toBeTruthy();
    expect.soft(screen.queryByText(/Tiếp tục vòng F2L: còn 1 lượt/)).toBeTruthy();
    expect.soft(screen.queryByText(/Lịch sử không còn đủ lượt luyện/)).toBeTruthy();
    if(window.location.pathname!=="/coach")return; // baseline already exposes bad navigation
    act(()=>{updateSolveHistory("p0",{penalty:"+2"});});
    expect(ready()).toBeTruthy();expect(screen.queryByText(/Lịch sử không còn đủ lượt luyện/)).toBeNull();now+=1000;fireEvent.click(ready());
    expect(window.location.pathname).toBe("/timer");
    expect(window.location.search).toMatch(/coach=remeasure/);
    expect(readCoachDrill()).toEqual({...originalCycle,remeasureAt:now});
  });

  it("does not write a checkpoint if a qualifying drill was deleted just before launch",()=>{
    seed();mount();expect(ready()).toBeTruthy();
    externalWrite(()=>deleteSolveHistory("p1"));
    const raw=localStorage.getItem("cfop-solve-history-v1");
    now+=1000;fireEvent.click(ready());
    expect.soft(window.location.pathname).toBe("/coach");
    expect.soft(readCoachDrill()).toEqual(originalCycle);
    expect.soft(screen.queryByText(/Case hợp lệ: 9\/10/)).toBeTruthy();
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
  });

  it("does not overwrite a newer cycle when a stale ready action is clicked",()=>{
    seed();mount();expect(ready()).toBeTruthy();
    const newer={phase:"oll" as const,startedAt:NOW-1000,remeasureAt:null};
    act(()=>{expect(writeCoachDrill(coachDrillStorageKey(),newer)).toBe(true);});
    // The old drill card can still be visible until its separate storage event.
    expect(ready()).toBeTruthy();
    const raw=localStorage.getItem("cfop-solve-history-v1");
    now+=1000;fireEvent.click(ready());
    expect.soft(window.location.pathname).toBe("/coach");
    expect.soft(readCoachDrill()).toEqual(newer);
    expect.soft(screen.queryByText(/Case hợp lệ: 0\/10/)).toBeTruthy();
    expect.soft(screen.queryByText(/Vòng luyện vừa thay đổi/)).toBeTruthy();
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
  });
});
