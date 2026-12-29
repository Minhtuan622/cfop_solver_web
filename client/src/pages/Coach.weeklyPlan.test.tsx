// @vitest-environment jsdom
import { act,cleanup,fireEvent,render,screen,within } from "@testing-library/react";
import { afterEach,beforeEach,describe,expect,it,vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { ACCOUNT_OWNER_KEY } from "@/lib/accountData";
import { CFOP_CLOUD_APPLIED_EVENT } from "@/lib/cloudSyncSignal";
import { coachDrillStorageKey, readCoachDrill, writeCoachDrill } from "@/features/coach/lib/coachDrillPreference";
import { crossPracticeKey, saveCrossPractice, clearCrossPractice } from "@/features/coach/lib/coachCrossPractice";
import { writeCrossCycle } from "@/features/coach/lib/coachCrossCycle";
import { F2L_4WAY_CASES } from "@/features/cfop/lib/cfopCatalogData";
import { drawPractice, loadPracticeCases } from "@/features/timer/lib/practiceScrambles";
import { f2lEntries } from "@/features/coach/lib/coachF2LInsights.fixtures";
import { importSolveHistory, reassignSolveSession, type SolveHistoryEntry } from "@/lib/solveHistory";
import { restoreSessions, removeSession, type SolveSession } from "@/lib/solveSessions";
import Coach from "./Coach";
const NOW=1_800_000_000_000;
let now=NOW;
function solve(id:string,createdAt:number,source:SolveHistoryEntry["source"]="manual"):SolveHistoryEntry {
  const durations=[1000,7000,1000,1000];
  return {id,createdAt,elapsedMs:10000,inspectionMs:0,input:"R U",inputKind:"scramble",solution:"",moves:0,note:"",tags:[],eventId:"333",source,penalty:"none",
    phaseSplits:(["Cross","F2L","OLL","PLL"] as const).map((phase,i)=>({phase,elapsedMs:durations[i],markedAtMs:durations.slice(0,i+1).reduce((a,b)=>a+b,0)}))};
}
const mount=()=>render(<LanguageProvider><Coach/></LanguageProvider>);
const section=()=>within(screen.getByRole("region",{name:"Việc ưu tiên tuần này"}));
const history=(entries:SolveHistoryEntry[])=>{
  localStorage.setItem("cfop-solve-history-v1",JSON.stringify(entries));
  window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT));
};
beforeEach(()=>{now=NOW;localStorage.clear();localStorage.setItem("cfop-language","vi");vi.spyOn(Date,"now").mockImplementation(()=>now);});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
describe("weekly plan through Coach",()=>{
  it("shows both independently qualified phase remeasurements without hiding disagreement", () => {
    const start = NOW - 60000, remeasureAt = start + 30000;
    const timed = (id: string, at: number, f2l: number, source: SolveHistoryEntry["source"] = "manual"): SolveHistoryEntry => ({
      ...solve(id, at, source), elapsedMs: f2l + 3000,
      phaseSplits: [1000, f2l, 1000, 1000].map((elapsedMs, i, all) => ({
        phase: (["Cross", "F2L", "OLL", "PLL"] as const)[i], elapsedMs,
        markedAtMs: all.slice(0, i + 1).reduce((sum, value) => sum + value, 0),
      })),
    });
    const before = [
      ...Array.from({ length: 5 }, (_, i) => timed("manualBefore" + i, start - 86400000, 7000)),
      ...Array.from({ length: 5 }, (_, i) => timed("smartBefore" + i, start - 86400000, 4000, "smartcube")),
    ];
    const draw = drawPractice("f2l", F2L_4WAY_CASES, { exactId: "F2L-01", random: () => 0 });
    const practice = Array.from({ length: 10 }, (_, i) => ({
      ...solve("drill" + i, start + 4000 + i), elapsedMs: 2000, phaseSplits: [],
      input: draw.scramble, sessionId: "practice:f2l", tags: [draw.caseId],
    }));
    const after = [
      ...Array.from({ length: 5 }, (_, i) => timed("manualAfter" + i, NOW - 1000, 5000)),
      ...Array.from({ length: 5 }, (_, i) => timed("smartAfter" + i, NOW - 1000, 6000, "smartcube")),
    ];
    history([...before, ...practice, ...after]);
    expect(writeCoachDrill(coachDrillStorageKey(), { phase: "f2l", startedAt: start, remeasureAt })).toBe(true);
    mount();
    expect(screen.getByText(/F2L \(ghi mốc thủ công\): trước 00:07.00 \(5 lượt\), sau 00:05.00 \(5 lượt\)/)).toBeTruthy();
    expect(screen.getByText(/F2L \(Smart Cube\): trước 00:04.00 \(5 lượt\), sau 00:06.00 \(5 lượt\)/)).toBeTruthy();
    expect(section().getByText(/Vòng F2L đủ dữ liệu đối chiếu/)).toBeTruthy();
    expect(screen.getByText(/không chứng minh bài luyện gây cải thiện/)).toBeTruthy();
    act(() => history([...before, ...practice, ...after.slice(0, 9), { ...after[9], penalty: "+2" }]));
    expect(screen.queryByText(/F2L \(Smart Cube\): trước/)).toBeNull();
    expect(screen.getByText(/F2L \(ghi mốc thủ công\)/)).toBeTruthy();
    expect(section().getByText(/Vòng F2L đủ dữ liệu đối chiếu/)).toBeTruthy();
  });

  it("prepares a comparable baseline before recommending a new cycle", () => {
    const old = Array.from({length:5},(_,i)=>solve("older"+i,NOW-8*86400000-i));
    const recent = [
      ...Array.from({length:3},(_,i)=>solve("manual"+i,NOW-20000-i)),
      ...Array.from({length:2},(_,i)=>solve("smart"+i,NOW-30000-i,"smartcube")),
    ];
    history([...old,...recent]);
    mount();
    expect(section().getByText(/Trước vòng F2L, ghi thêm 2 lượt/)).toBeTruthy();
    expect(section().getByText(/Mốc nền 7 ngày cùng cách đo: 3\/5/)).toBeTruthy();
    expect(section().queryByText(/Ưu tiên F2L: luyện 10 lượt/)).toBeNull();
    act(()=>history([...old,...recent,{...solve("penalty",NOW-1000),penalty:"+2"},solve("valid",NOW-2000)]));
    expect(section().getByText(/Trước vòng F2L, ghi thêm 1 lượt/)).toBeTruthy();
    act(()=>history([...old,...recent,solve("valid1",NOW-2000),solve("valid2",NOW-3000)]));
    expect(section().getByText(/Ưu tiên F2L: luyện 10 lượt/)).toBeTruthy();
  });
  it("prefers recent Smart Cube evidence when it is closer to a comparable baseline", () => {
    const old = Array.from({length:7},(_,i)=>solve("older"+i,NOW-8*86400000-i));
    const recent = [
      ...Array.from({length:2},(_,i)=>solve("manual"+i,NOW-20000-i)),
      ...Array.from({length:4},(_,i)=>solve("smart"+i,NOW-30000-i,"smartcube")),
    ];
    history([...old,...recent]);
    mount();
    expect(section().getByText(/Trước vòng F2L, ghi thêm 1 lượt.*Smart Cube/)).toBeTruthy();
    expect(section().getByText(/Mốc nền 7 ngày cùng cách đo: 4\/5/)).toBeTruthy();
    act(()=>history([...old,...recent,solve("validSmart",NOW-1000,"smartcube")]));
    expect(section().getByText(/Ưu tiên F2L: luyện 10 lượt/)).toBeTruthy();
  });
  it("uses a single goal evidence clock and refreshes both views at the seven-day boundary",()=>{
    history(Array.from({length:10},(_,i)=>solve("edge"+i,NOW-7*86400000)));
    mount();
    now+=1;
    fireEvent.click(screen.getByRole("button",{name:"Sub-15"}));
    expect(screen.getByText("Đạt mục tiêu luyện tuần theo tiêu chí bên dưới.")).toBeTruthy();
    expect(section().getByText(/Mục tiêu Sub-15: đã đạt/)).toBeTruthy();
    act(()=>window.dispatchEvent(new Event("focus")));
    expect(screen.getByText("Chưa có lượt giải 3×3 đầy đủ hợp lệ để phân tích trong 7 ngày gần nhất.")).toBeTruthy();
    expect(section().getByText(/Mục tiêu Sub-15: còn 10 lượt/)).toBeTruthy();
    expect(section().queryByText(/Mục tiêu Sub-15: đã đạt/)).toBeNull();
    const fresh=Array.from({length:10},(_,i)=>solve("new"+i,now-1000));
    act(()=>history(fresh));
    expect(screen.getByText("Đạt mục tiêu luyện tuần theo tiêu chí bên dưới.")).toBeTruthy();
    expect(section().getByText(/Mục tiêu Sub-15: đã đạt/)).toBeTruthy();
  });
  it("tracks selected goal, actual cycle evidence and same-method recovery, then clears old owner state",()=>{
    const before=Array.from({length:5},(_,i)=>solve("before"+i,NOW-86400000-i*1000));
    history(before);
    mount();
    expect(section().getByText(/Ưu tiên F2L: luyện 10 lượt/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Sub-15"}));
    expect(section().getByText(/Mục tiêu Sub-15: còn 5 lượt/)).toBeTruthy();
    act(()=>{ expect(writeCoachDrill(coachDrillStorageKey(),{phase:"f2l",startedAt:NOW,remeasureAt:null})).toBe(true); });
    expect(section().getByText(/Tiếp tục vòng F2L: còn 10 lượt/)).toBeTruthy();
    now+=30000;
    const draw=drawPractice("f2l",F2L_4WAY_CASES,{exactId:"F2L-01",random:()=>0});
    const practice=Array.from({length:10},(_,i)=>({...solve("practice"+i,NOW+11000+i*1000),input:draw.scramble,sessionId:"practice:f2l",tags:[draw.caseId]}));
    act(()=>history([...before,...practice.slice(0,3)]));
    expect(section().getByText(/Tiếp tục vòng F2L: còn 7 lượt/)).toBeTruthy();
    expect(section().getByText(/Mục tiêu Sub-15: còn 5 lượt/)).toBeTruthy();
    act(()=>history([...before,...practice]));
    expect(section().getByText(/Vòng F2L đã đủ lượt luyện/)).toBeTruthy();
    act(()=>{writeCoachDrill(coachDrillStorageKey(),{phase:"f2l",startedAt:NOW,remeasureAt:now});});
    now+=60000;
    const after=Array.from({length:5},(_,i)=>solve("after"+i,now-i*1000,i<2?"manual":"smartcube"));
    act(()=>history([...before,...practice,...after]));
    expect(section().getByText(/Đang đo lại F2L: còn 3 mẫu/)).toBeTruthy();
    expect(section().getByText(/Mục tiêu Sub-15: đã đạt/)).toBeTruthy();
    act(()=>history([...before.slice(0,4),...practice,...after]));
    expect(section().getByText(/Vòng F2L thiếu mốc nền cùng phương pháp/)).toBeTruthy();
    act(()=>{
      localStorage.setItem(ACCOUNT_OWNER_KEY,"42");
      history([]);
    });
    expect(section().getByText(/Ghi thêm 5 lượt 3×3 đầy đủ hợp lệ/)).toBeTruthy();
    expect(section().queryByText(/Vòng F2L thiếu/)).toBeNull();
  });

  it("retains weekly goal evidence after actual history session merge, without counting isolated case drills", () => {
    const draw = drawPractice("f2l", F2L_4WAY_CASES, { exactId: "F2L-01", random: () => 0 });
    const sessions: SolveSession[] = [
      { id: "regular", name: "Regular", kind: "normal", eventId: "333", createdAt: NOW-10000 },
      { id: "practice:isolated", name: "F2L Practice", kind: "practice", eventId: "333", createdAt: NOW-10000 },
    ];
    const ordinary = Array.from({length: 5}, (_,i) => ({ ...solve("ordinary"+i,NOW-2000-i),sessionId:"regular",tags:i === 0 ? [draw.caseId] : [] }));
    const practice = Array.from({length: 5}, (_,i) => ({
      ...solve("isolated"+i,NOW-1000-i),elapsedMs:2000,phaseSplits:[],input:draw.scramble,sessionId:"practice:isolated",tags:[draw.caseId],
    }));
    importSolveHistory({entries:[...ordinary,...practice],sessions});
    restoreSessions(sessions);
    mount();
    fireEvent.click(screen.getByRole("button",{name:"Sub-15"}));
    expect(section().getByText(/Mục tiêu Sub-15: còn 5 lượt/)).toBeTruthy();
    act(()=>{
      reassignSolveSession("practice:isolated","regular");
      removeSession("practice:isolated");
      window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT));
    });
    expect(section().getByText(/Mục tiêu Sub-15: còn 5 lượt/)).toBeTruthy();
    expect(section().queryByText(/Mục tiêu Sub-15: đã đạt/)).toBeNull();
  });

  it.each(["coll","ollcp"] as const)("does not mark the Sub-15 goal complete after merging a real %s practice session", async kind => {
    const draw = drawPractice(kind, await loadPracticeCases(kind), { random: () => 0.25 });
    const sessions: SolveSession[] = [
      { id:"regular",name:"Regular",kind:"normal",eventId:"333",createdAt:NOW-10000 },
      { id:"practice:advanced",name:"Advanced Practice",kind:"practice",eventId:"333",createdAt:NOW-10000 },
    ];
    const ordinary=Array.from({length:5},(_,i)=>({...solve("ordinary"+i,NOW-2000-i),sessionId:"regular",tags:i===0?[draw.caseId]:[]}));
    const practice=Array.from({length:5},(_,i)=>({...solve("isolated"+i,NOW-1000-i),elapsedMs:2000,phaseSplits:[],input:draw.scramble,sessionId:"practice:advanced",tags:[draw.caseId]}));
    importSolveHistory({entries:[...ordinary,...practice],sessions});
    restoreSessions(sessions);
    mount();
    fireEvent.click(screen.getByRole("button",{name:"Sub-15"}));
    expect(section().getByText(/Mục tiêu Sub-15: còn 5 lượt/)).toBeTruthy();
    act(()=>{
      reassignSolveSession("practice:advanced","regular");
      removeSession("practice:advanced");
      window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT));
    });
    expect(section().getByText(/Mục tiêu Sub-15: còn 5 lượt/)).toBeTruthy();
    expect(section().queryByText(/Mục tiêu Sub-15: đã đạt/)).toBeNull();
  });

  it("refreshes Cross progress after local saves, DNF, clear, and ending tracking without changing Timer history",()=>{
    const before=Array.from({length:5},(_,i)=>solve("before"+i,NOW-86400000-i*1000));
    history(before);
    mount();
    const key=crossPracticeKey();
    const cycle={id:"cross-cycle",startedAt:NOW,remeasureAt:null};
    act(()=>{expect(writeCrossCycle(key,null,cycle)).toBe(true);});
    expect(section().getByText(/Tiếp tục vòng Cross: còn 10 lượt/)).toBeTruthy();
    now+=5000;
    act(()=>{expect(saveCrossPractice(key,{id:"correct",startedAt:now-1000,createdAt:now,elapsedMs:1000,outcome:"correct"})).not.toBeNull();});
    expect(section().getByText(/Tiếp tục vòng Cross: còn 9 lượt/)).toBeTruthy();
    now+=5000;
    act(()=>{saveCrossPractice(key,{id:"dnf",startedAt:now-1000,createdAt:now,elapsedMs:1000,outcome:"DNF"});});
    expect(section().getByText(/Tiếp tục vòng Cross: còn 9 lượt/)).toBeTruthy();
    act(()=>{clearCrossPractice(key);});
    expect(section().getByText(/Tiếp tục vòng Cross: còn 10 lượt/)).toBeTruthy();
    act(()=>{writeCrossCycle(key,cycle,null);});
    expect(section().getByText(/Ưu tiên F2L: luyện 10 lượt/)).toBeTruthy();
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(JSON.stringify(before));
  });

  it("uses the same temporary goal selection when quota rejects persistence",()=>{
    const original=Storage.prototype.setItem;
    vi.spyOn(Storage.prototype,"setItem").mockImplementation(function(this:Storage,key:string,value:string){
      if(key==="cfop-coach-goal-v1")throw new Error("full");
      return original.call(this,key,value);
    });
    mount();
    fireEvent.click(screen.getByRole("button",{name:"Sub-10"}));
    expect(section().getByText(/Mục tiêu Sub-10: còn 10 lượt/)).toBeTruthy();
    expect(section().getByText(/Lựa chọn mục tiêu chỉ áp dụng lần mở trang này/)).toBeTruthy();
    expect(localStorage.getItem("cfop-coach-goal-v1")).toBeNull();
  });

  it("offers tracked exact case only for a fresh priority with a comparable baseline and no active cycle",async()=>{
    const oldCases=f2lEntries(now-8*86400000);
    const old=[...oldCases,...Array.from({length:12},(_,i)=>solve("old"+i,now-8*86400000-i))];
    const recent=[...Array.from({length:3},(_,i)=>solve("manual"+i,now-20000-i)),...Array.from({length:2},(_,i)=>solve("smart"+i,now-30000-i,"smartcube"))];
    history([...old,...recent]);mount();
    const exactName="Bắt đầu vòng luyện với F2L-04-BL";
    await section().findByRole("link",{name:"Mở bài ôn F2L-04-BL"});
    expect(section().getByText(/Trước vòng F2L, ghi thêm 2 lượt/)).toBeTruthy();
    expect(section().queryByRole("button",{name:exactName})).toBeNull();
    expect(screen.getByRole("button",{name:"Bắt đầu luyện F2L"})).toBeTruthy();
    const ready=[...old,...recent,solve("valid1",now-2000),solve("valid2",now-3000)];
    act(()=>history(ready));
    await section().findByRole("button",{name:exactName});
    const cross={id:"cross",startedAt:now,remeasureAt:null};
    act(()=>{expect(writeCrossCycle(crossPracticeKey(),null,cross)).toBe(true);});
    expect(section().queryByRole("button",{name:exactName})).toBeNull();
    act(()=>{expect(writeCrossCycle(crossPracticeKey(),cross,null)).toBe(true);});
    await section().findByRole("button",{name:exactName});
    act(()=>{expect(writeCoachDrill(coachDrillStorageKey(),{phase:"f2l",startedAt:now,remeasureAt:null})).toBe(true);});
    expect(section().queryByRole("button",{name:exactName})).toBeNull();
    act(()=>{expect(writeCoachDrill(coachDrillStorageKey(),null)).toBe(true);});
    await section().findByRole("button",{name:exactName});
    act(()=>history(ready.filter(entry=>!oldCases.some(item=>item.id===entry.id))));
    expect(section().queryByRole("button",{name:exactName})).toBeNull();
    expect(section().queryByRole("link",{name:"Mở bài ôn F2L-04-BL"})).toBeNull();
    expect(screen.getByRole("button",{name:"Bắt đầu luyện F2L"})).toBeTruthy();
  });
  it("does not start an exact cycle from a stale history snapshot before a refresh event",async()=>{
    sessionStorage.clear();
    const ready=[...f2lEntries(now),...Array.from({length:12},(_,i)=>solve("phase"+i,now-2000-i))];
    history(ready);mount();
    const button=await section().findByRole("button",{name:"Bắt đầu vòng luyện với F2L-04-BL"});
    const href=window.location.href;
    // An updated but still baseline-sufficient snapshot is not the case evidence
    // displayed before the storage event/next refresh.
    localStorage.setItem("cfop-solve-history-v1",JSON.stringify(ready.map((entry,i)=>i===0?{...entry,note:"Updated"}:entry)));
    fireEvent.click(button);
    expect(readCoachDrill()).toBeNull();
    expect(window.location.href).toBe(href);
    expect(sessionStorage.getItem("cfop-coach-timer-request-v1")).toBeNull();
    expect(section().getByRole("alert").textContent).toMatch(/Chưa mở Timer/);
  });
  it("rechecks the seven-day baseline at the moment an exact cycle would start",async()=>{
    sessionStorage.clear();
    const ready=[...f2lEntries(now),...Array.from({length:12},(_,i)=>solve("phase"+i,now-2000-i))];
    history(ready);mount();
    const button=await section().findByRole("button",{name:"Bắt đầu vòng luyện với F2L-04-BL"});
    const href=window.location.href;
    now+=7*86400000; // Same saved history and 30-day case cohort, but an expired baseline.
    fireEvent.click(button);
    expect(readCoachDrill()).toBeNull();
    expect(window.location.href).toBe(href);
    expect(sessionStorage.getItem("cfop-coach-timer-request-v1")).toBeNull();
    expect(section().getByRole("alert").textContent).toMatch(/Chưa mở Timer/);
    expect(section().getByText(/Trước vòng F2L, ghi thêm 5 lượt/)).toBeTruthy();
  });
  it("uses the single measured case result only while the matching history snapshot is current",async()=>{
    const entries=f2lEntries(now);
    const phase=Array.from({length:12},(_,i)=>solve("phase"+i,now-10000-i*1000));
    // A measured F2L bottleneck with enough real trace evidence for a precise case.
    localStorage.setItem("cfop-solve-history-v1",JSON.stringify([...entries,...phase]));
    mount();
    const review=await section().findByRole("link",{name:"Mở bài ôn F2L-04-BL"});
    expect(review.getAttribute("href")).toBe("/learn/review?lane=cfop&case=F2L-04-BL");
    act(()=>history(phase));
    expect(section().queryByRole("link",{name:"Mở bài ôn F2L-04-BL"})).toBeNull();
    expect(section().getByText(/Ưu tiên F2L: luyện 10 lượt/)).toBeTruthy();
  });

  it("explains which measured weekly goal criteria are unmet, not a future solve quota",()=>{
    const measured=(id:string,elapsedMs:number,penalty:SolveHistoryEntry["penalty"]="none")=>({...solve(id,NOW-1000),elapsedMs,penalty,phaseSplits:[]});
    history([...Array.from({length:9},(_,i)=>measured("fast"+i,10000)),measured("long",58000,"+2")]);
    mount();
    fireEvent.click(screen.getByRole("button",{name:"Sub-15"}));
    expect(section().getByText(/Trung bình các lượt hợp lệ .*chưa thấp hơn mốc/)).toBeTruthy();
    expect(section().queryByText(/Trong mẫu hiện tại/)).toBeNull();
    act(()=>history([...Array.from({length:8},(_,i)=>measured("fast"+i,10000)),...Array.from({length:3},(_,i)=>measured("dnf"+i,0,"DNF"))]));
    expect(section().getByText(/8\/11 lượt dưới mốc; tiêu chí cần ít nhất 9\/11/)).toBeTruthy();
    expect(section().queryByText(/Trung bình các lượt hợp lệ/)).toBeNull();
    act(()=>history(Array.from({length:10},(_,i)=>measured("dnf"+i,0,"DNF"))));
    expect(section().getByText(/0\/10 lượt dưới mốc; tiêu chí cần ít nhất 8\/10/)).toBeTruthy();
    expect(section().getByText(/Chưa có lượt hợp lệ để tính trung bình/)).toBeTruthy();
    act(()=>history([...Array.from({length:8},(_,i)=>measured("fast"+i,10000)),measured("dnf",0,"DNF"),measured("equal",13000,"+2")]));
    expect(section().getByText(/Mục tiêu Sub-15: đã đạt/)).toBeTruthy();
    expect(section().queryByText(/Trong mẫu hiện tại|Trung bình các lượt hợp lệ|Chưa có lượt hợp lệ để tính trung bình/)).toBeNull();
  });
});
