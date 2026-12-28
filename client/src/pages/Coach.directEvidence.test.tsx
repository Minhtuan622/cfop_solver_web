import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CFOP_CLOUD_APPLIED_EVENT } from "@/lib/cloudSyncSignal";
import { importSolveHistory, reassignSolveSession, readSolveHistory, updateSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { restoreSessions, removeSession, readStoredSessions, type SolveSession } from "@/lib/solveSessions";
import { drawPractice, type PracticeCase } from "@/features/timer/lib/practiceScrambles";
import { ONE_LLL_DIRECT_CASES,ZBLL_DIRECT_CASES } from "@/features/last-layer/lib/directCaseCatalogData";
import { HistoryBento } from "@/features/history/components/HistoryBento";
import { phaseComposition } from "@/features/history/lib/phaseComposition";
import Coach from "./Coach";

const { load }=vi.hoisted(()=>({load:vi.fn()}));
vi.mock("@/features/timer/lib/practiceScrambles",async importOriginal=>{
  const actual=await importOriginal<typeof import("@/features/timer/lib/practiceScrambles")>();
  return {...actual, loadPracticeCases: (kind: string)=>["zbll","1lll"].includes(kind) ? load(kind) : actual.loadPracticeCases(kind as never)};
});
vi.mock("@/features/history/components/HistoryTrendChart",()=>({HistoryTrendChart:()=>null}));
const NOW = 1_800_000_000_000;
const sessions: SolveSession[]=[
  {id:"regular",name:"Regular",eventId:"333",kind:"normal",createdAt:NOW-100000},
  {id:"practice:direct",name:"Direct practice",eventId:"333",kind:"practice",createdAt:NOW-100000},
];
const full=(id:string,elapsedMs=10000,patch:Partial<SolveHistoryEntry>={}):SolveHistoryEntry=>{
  const durations=elapsedMs===10000?[1000,6000,1000,2000]:[200,1000,400,400];
  return { id,createdAt:NOW-1000,elapsedMs,inspectionMs:0,input:"R U",inputKind:"scramble",solution:"",moves:0,note:"",tags:[],
    eventId:"333",source:"manual",penalty:"none",sessionId:"regular",phaseSplits:(["Cross","F2L","OLL","PLL"] as const).map((phase,i)=>({phase,elapsedMs:durations[i],markedAtMs:durations.slice(0,i+1).reduce((a,b)=>a+b,0)})),...patch };
};
const rows=(kind:"zbll"|"1lll"):readonly PracticeCase[] => (kind==="zbll"?ZBLL_DIRECT_CASES:ONE_LLL_DIRECT_CASES).map(row=>({...row,name:row.id}));
const draw=(kind:"zbll"|"1lll")=>drawPractice(kind,rows(kind),{random:()=>0.3});
const deferred=()=>{
  let resolve!:(value:readonly PracticeCase[])=>void, reject!:(reason:Error)=>void;
  const promise=new Promise<readonly PracticeCase[]>((r,j)=>{resolve=r;reject=j;});
  return {promise,resolve,reject};
};
const initial=(count=5)=>Array.from({length:count},(_,i)=>full("regular"+i));
const practice=(kind:"zbll"|"1lll",count=5)=>{
  const item=draw(kind);
  return Array.from({length:count},(_,i)=>full("practice"+i,2000,{sessionId:"practice:direct",input:item.scramble,tags:[item.caseId]}));
};
const save=(entries:SolveHistoryEntry[])=>{
  importSolveHistory({entries,sessions});restoreSessions(sessions);
};
const notify=()=>window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT));
const goal=()=>screen.getByRole("button",{name:"Sub-15"});
const pending=/Checking ZBLL\/1LLL practice records/;
const failure=/ZBLL\/1LLL practice records could not be verified/;
const renderCoach=()=>render(<LanguageProvider><Coach/></LanguageProvider>);
beforeEach(()=>{
  localStorage.clear();localStorage.setItem("cfop-language","en");vi.spyOn(Date,"now").mockReturnValue(NOW);load.mockReset();
});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
describe("private lazy direct evidence through existing Coach and History entry points",()=>{
  it("normal-only history and unmerged practice use no direct catalog request",()=>{
    save([...initial(),...practice("zbll")]);renderCoach();fireEvent.click(goal());
    expect(load).not.toHaveBeenCalled();
    expect(screen.getByText("5/5 attempts under Sub-15")).toBeTruthy();
  });
  it.each(["zbll","1lll"] as const)("withholds goal after actual %s session merge, preserves same-tag ordinary and chosen goal",async kind=>{
    const request=deferred();load.mockReturnValue(request.promise);
    const item=draw(kind);save([...initial(),...practice(kind)]);renderCoach();
    fireEvent.click(goal());
    expect(screen.getByText("5/5 attempts under Sub-15")).toBeTruthy();
    act(()=>{
      reassignSolveSession("practice:direct","regular");removeSession("practice:direct");
      // Actual normal solve with same harmless annotation, unrelated scramble.
      updateSolveHistory("regular0",{tags:[item.caseId]});notify();
    });
    expect(load).toHaveBeenCalledExactlyOnceWith(kind);
    expect(screen.queryByText("5/5 attempts under Sub-15")).toBeNull();
    expect(screen.queryByText("10/10 attempts under Sub-15")).toBeNull();
    expect(screen.getAllByText(pending).length).toBeGreaterThan(0);
    expect(goal().getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("region",{name:"Cross-only practice"})).toBeTruthy();
    const raw=localStorage.getItem("cfop-solve-history-v1");
    await act(async()=>request.resolve(rows(kind)));
    expect(await screen.findByText("5/5 attempts under Sub-15")).toBeTruthy();
    expect(goal().getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByText("10/10 attempts under Sub-15")).toBeNull();
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
  });
  it("real dynamic catalog loader remains functional and preserves temporary goal selection on storage failure",async()=>{
    const original=Storage.prototype.setItem;
    vi.spyOn(Storage.prototype,"setItem").mockImplementation(function(this:Storage,key:string,value:string){
      if(key==="cfop-coach-goal-v1") throw new Error("synthetic quota");
      return original.call(this,key,value);
    });
    load.mockImplementation(async (kind:"zbll"|"1lll")=>{
      const actual=await vi.importActual<typeof import("@/features/timer/lib/practiceScrambles")>("@/features/timer/lib/practiceScrambles");
      return actual.loadPracticeCases(kind);
    });
    save([...initial(),...practice("1lll")]);renderCoach();fireEvent.click(goal());
    expect(goal().getAttribute("aria-pressed")).toBe("true");
    act(()=>{reassignSolveSession("practice:direct","regular");removeSession("practice:direct");notify();});
    expect(screen.getByRole("region",{name:"Cross-only practice"})).toBeTruthy();
    expect(await screen.findByText("5/5 attempts under Sub-15")).toBeTruthy();
    expect(goal().getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText(/goal selection applies only to this visit/i)).toBeTruthy();
    expect(load).toHaveBeenCalledExactlyOnceWith("1lll");
  });
  it("old lazy resolution cannot paint over the newer snapshot; errors withhold and retry",async()=>{
    const first=deferred(),second=deferred(),retry=deferred();
    load.mockImplementation((kind: string)=>kind==="zbll"?first.promise:second.promise);
    save([...initial(),...practice("zbll")]);
    reassignSolveSession("practice:direct","regular");removeSession("practice:direct");
    renderCoach();fireEvent.click(goal());
    expect(screen.getAllByText(pending).length).toBeGreaterThan(0);
    act(()=>{save([...initial(),...practice("1lll")]);reassignSolveSession("practice:direct","regular");removeSession("practice:direct");notify();});
    expect(load.mock.calls.map(call=>call[0])).toEqual(["zbll","1lll"]);
    await act(async()=>first.resolve(rows("zbll")));
    expect(screen.getAllByText(pending).length).toBeGreaterThan(0);
    expect(screen.queryByText("5/5 attempts under Sub-15")).toBeNull();
    await act(async()=>second.reject(new Error("temporary chunk failure")));
    expect(screen.getAllByText(failure).length).toBeGreaterThan(0);
    expect(goal().getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByText("10/10 attempts under Sub-15")).toBeNull();
    load.mockReturnValue(retry.promise);
    fireEvent.click(screen.getByRole("button",{name:"Retry verification"}));
    expect(screen.getAllByText(pending).length).toBeGreaterThan(0);
    await act(async()=>retry.resolve(rows("1lll")));
    expect(await screen.findByText("5/5 attempts under Sub-15")).toBeTruthy();
    expect(goal().getAttribute("aria-pressed")).toBe("true");
  });
  it("History phase row gates real shared phaseComposition without hiding other metrics",async()=>{
    const request=deferred();load.mockReturnValue(request.promise);
    const item=draw("zbll");
    save([full("ordinary",10000,{tags:[item.caseId]}),...practice("zbll",1)]);
    reassignSolveSession("practice:direct","regular");removeSession("practice:direct");
    const entries=readSolveHistory(),metadata=readStoredSessions();
    const before=phaseComposition(entries,metadata,NOW);
    expect(before?.map(row=>row.value)).toEqual([600,3500,700,1200]);
    render(<LanguageProvider><HistoryBento filtered={entries} valid={[10000,2000]} chart={[]} phaseSessions={metadata}/></LanguageProvider>);
    expect(screen.getByText("Best single")).toBeTruthy();
    const phase=screen.getByRole("button",{name:/Average per stage/});
    expect(phase.textContent).toContain("—");fireEvent.click(phase);
    expect(await screen.findByText(pending)).toBeTruthy();
    await act(async()=>request.resolve(rows("zbll")));
    await waitFor(()=>expect(screen.getByRole("button",{name:/Average per stage/}).textContent).toContain("10.00"));
    expect(screen.getByText("F2L").parentElement?.textContent).toBe("F2L6.00");
    expect(load).toHaveBeenCalledExactlyOnceWith("zbll");
  });
  it("History phase error does not reuse prior phase values, and new unmeasured data skips lazy checking",async()=>{
    const request=deferred(), retry=deferred();
    load.mockReturnValue(request.promise);
    const normal=[full("ordinary")];
    const item=draw("1lll");
    const merged=[full("ordinary",10000,{tags:[item.caseId]}),full("isolated",2000,{tags:[item.caseId],input:item.scramble})];
    const view=(entries:SolveHistoryEntry[])=> <LanguageProvider><HistoryBento filtered={entries} valid={entries.map(row=>row.elapsedMs)} chart={[]} phaseSessions={sessions}/></LanguageProvider>;
    const {rerender}=render(view(normal));
    expect(screen.getByRole("button",{name:/Average per stage/}).textContent).toContain("10.00");
    expect(load).not.toHaveBeenCalled();
    rerender(view(merged));
    const phase=screen.getByRole("button",{name:/Average per stage/});
    expect(phase.textContent).toContain("—");expect(phase.textContent).not.toContain("10.00");
    fireEvent.click(phase);
    await act(async()=>request.reject(new Error("chunk unavailable")));
    expect(screen.getByText(failure)).toBeTruthy();expect(screen.getByText("Best single")).toBeTruthy();
    load.mockReturnValue(retry.promise);fireEvent.click(screen.getByRole("button",{name:"Retry verification"}));
    expect(screen.getByText(pending)).toBeTruthy();
    // New input has no affected measured record; old pending response must
    // not suppress or fabricate the newer composition. Ordinary untagged
    // measured sample is still valid.
    const next=[full("fresh"),full("unmeasured",2000,{input:item.scramble,tags:[item.caseId],phaseSplits:[]})];
    rerender(view(next));
    expect(screen.getByRole("button",{name:/Average per stage/}).textContent).toContain("10.00");
    expect(load).toHaveBeenCalledTimes(2);
    await act(async()=>retry.resolve(rows("1lll")));
    expect(screen.getByRole("button",{name:/Average per stage/}).textContent).toContain("10.00");
    expect(screen.queryByText(pending)).toBeNull();
  });
  it("keeps verified direct evidence through a fresh snapshot with unrelated new ordinary solves",async()=>{
    const request=deferred();load.mockReturnValue(request.promise);
    save([...initial(),...practice("zbll")]);
    reassignSolveSession("practice:direct","regular");removeSession("practice:direct");
    renderCoach();fireEvent.click(goal());
    await act(async()=>request.resolve(rows("zbll")));
    expect(await screen.findByText("5/5 attempts under Sub-15")).toBeTruthy();
    // A fresh history/session snapshot with exactly the same direct-case
    // inputs can reuse classification; compute the new total immediately.
    act(()=>{importSolveHistory({entries:[...readSolveHistory(),full("new-ordinary")]});notify();});
    expect.soft(load).toHaveBeenCalledExactlyOnceWith("zbll");
    expect.soft(screen.queryByText(pending)).toBeNull();
    expect(screen.getByText("6/6 attempts under Sub-15")).toBeTruthy();
  });
});
