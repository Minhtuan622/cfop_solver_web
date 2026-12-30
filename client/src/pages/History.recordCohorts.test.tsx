import { act,cleanup,fireEvent,render,screen,within } from "@testing-library/react";
import { afterEach,beforeEach,describe,expect,it,vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { importSolveHistory,readSolveHistory,type SolveHistoryEntry } from "@/lib/solveHistory";
import { restoreSessions,type SolveSession } from "@/lib/solveSessions";
import { applyCfopCloudState,createCfopCloudState } from "@/lib/cloudSync";
import { ACCOUNT_OWNER_KEY,adoptAccountData } from "@/lib/accountData";
import { PLL_CASES } from "@/features/cfop/lib/cfopCatalogData";
import { drawPractice } from "@/features/timer/lib/practiceScrambles";
import { invertAlgorithm } from "@/lib/fastCube";
import { averagesAt } from "@/features/history/lib/averagesAt";
import History from "./History";
import type { HistoryTrendPoint } from "@/features/history/lib/historyView";
const trend = vi.hoisted(() => ({ points: [] as HistoryTrendPoint[] }));

// Plot pixels are unrelated to this evidence; keep the real rows, detail
// average and RecordJourney summary, while avoiding chart geometry in jsdom.
vi.mock("@/features/history/components/lazyPlots",()=>({RecordPlot:()=>null,TrendPlot:({chart}:{chart:HistoryTrendPoint[]})=>{trend.points=chart;return null;},PhasePlot:()=>null}));
const NOW=Date.UTC(2026,11,28,12);
const sessions:SolveSession[]=["a","b"].map(id=>({id,name:id,kind:"normal",eventId:"333",createdAt:NOW-1000000}));
const solve=(id:string,index:number,elapsedMs:number,patch:Partial<SolveHistoryEntry>={}):SolveHistoryEntry=>({
  id,createdAt:NOW-60000+index*1000,elapsedMs,inspectionMs:0,input:"R U",inputKind:"scramble",
  source:"manual",eventId:"333",penalty:"none",moves:0,solution:"",note:"",tags:[],phaseSplits:[],...patch,
});
beforeEach(()=>{
  localStorage.clear();window.history.replaceState(null,"","/history");localStorage.setItem("cfop-language","en");vi.spyOn(Date,"now").mockReturnValue(NOW);
  vi.stubGlobal("matchMedia",(query:string)=>({matches:query==="(min-width: 1024px)"||query==="(min-width: 64rem) and (pointer: fine)",
    media:query,onchange:null,addEventListener:vi.fn(),removeEventListener:vi.fn(),addListener:vi.fn(),removeListener:vi.fn(),dispatchEvent:vi.fn()}));
});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
describe("History record UI agrees with the stored-session detail averages",()=>{
  it("does not award a phantom Ao5 break or badge from two ordinary 3-attempt sessions",()=>{
    const rows=Array.from({length:6},(_,i)=>solve("s"+i,i,20000-i*1000,{sessionId:i%2===0?"a":"b"}));
    importSolveHistory({entries:rows,sessions});restoreSessions(sessions);
    const saved=readSolveHistory();
    expect(saved).toHaveLength(6);
    expect(saved.every(row=>averagesAt(saved,row)?.ao5===undefined)).toBe(true);
    const raw=localStorage.getItem("cfop-solve-history-v1");
    render(<LanguageProvider><History/></LanguageProvider>);
    expect.soft(trend.points.map(point=>point.ao5)).toEqual([null,null,null,null,null,null]);
    const list=within(screen.getByRole("region",{name:/Solve list/}));
    expect.soft(list.queryAllByText("PB ao5")).toHaveLength(0);
    const row=list.getByRole("button",{name:/^15\.00/});fireEvent.click(row);
    const detail=screen.getByRole("dialog",{name:"Solve details"});
    expect(within(detail).queryByText(/Ao5 in session at this solve/)).toBeNull();
    fireEvent.click(within(detail).getByRole("button",{name:"Close details"}));
    fireEvent.click(screen.getByRole("button",{name:/Record journey/}));
    const journey=within(screen.getByRole("region",{name:"Record journey"}));
    expect.soft(journey.getByText(/Broke your single record/).textContent).toBe("Broke your single record 5 times and ao5 0 times");
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
  });

  it("keeps the recorded PLL pause without comparing it to isolated practice",()=>{
    const draw=drawPractice("pll",PLL_CASES,{exactId:"PLL-T",random:()=>0});
    const solution=invertAlgorithm(draw.scramble);const turns=solution.split(/\s+/);
    const practiceSession:SolveSession={id:"old-practice",name:"Practice",kind:"practice",eventId:"333",createdAt:NOW-1000000};
    const rows=[solve("own",5,1000,{source:"smartcube",input:"R U F",solution:"F' U' R'",moves:3,moveTimes:[0,500,1000]}),
      ...["old-practice","practice:pll","a"].map((sessionId,i)=>solve("drill"+i,i,turns.length*100+300,{
        source:"smartcube",sessionId,input:draw.scramble,solution,moves:turns.length,moveTimes:turns.map((_,j)=>j*100),tags:[draw.caseId],
      }))];
    importSolveHistory({entries:rows,sessions:[...sessions,practiceSession]});restoreSessions([...sessions,practiceSession]);
    const raw=localStorage.getItem("cfop-solve-history-v1");
    render(<LanguageProvider><History/></LanguageProvider>);
    fireEvent.click(within(screen.getByRole("region",{name:/Solve list/})).getByRole("button",{name:/^1\.00/}));
    const detail=within(screen.getByRole("dialog",{name:"Solve details"}));
    const pause=within(detail.getByRole("heading",{name:"Pause before each phase"}).parentElement!);
    expect(pause.getByText("0.50s")).toBeTruthy();
    expect(pause.queryByText(/recent avg|slower than usual/)).toBeNull();
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
  });

  it("keeps the exact historical session Ao5 when search hides its predecessors",()=>{
    const rows=Array.from({length:6},(_,i)=>solve("a"+i,i,10000+i*1000,{
      sessionId:"a", penalty:i===2?"+2":i===3?"DNF":"none", note:i===4||i===5?"picked":"",
    }));
    rows.push(solve("other",7,2000,{sessionId:"b"}),solve("other-event",8,2000,{eventId:"222"}));
    importSolveHistory({entries:rows,sessions});restoreSessions(sessions);
    const saved=readSolveHistory();
    const raw=localStorage.getItem("cfop-solve-history-v1");
    render(<LanguageProvider><History/></LanguageProvider>);
    const expected=["a4","a5"].map(id=>{
      const value=averagesAt(saved,saved.find(e=>e.id===id)!)?.ao5;
      return value==null?null:Number((value/1000).toFixed(2));
    });
    expect(expected).toEqual([13,14.33]);
    fireEvent.change(document.getElementById("history-search")!,{target:{value:"picked"}});
    expect(trend.points).toEqual([
      {solve:1,seconds:14,ao5:expected[0]},
      {solve:2,seconds:15,ao5:expected[1]},
    ]);
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
  });
});

describe("History session and date-range journey after cloud restore", () => {
  it("refreshes session metadata with solves so a new remote session does not leak into the selected default stats, including after reload", () => {
    const day = 86400000;
    const defaults = [30000,28000,26000,24000,22000,20000].map((ms,i)=>solve("default"+i,i,ms,{
      createdAt: NOW-(i<3?8:1)*day+i*1000,
    }));
    const remoteSession: SolveSession = {id:"remote",name:"Remote practice partner",eventId:"333",kind:"normal",createdAt:NOW-2*day};
    const remote = [10000,9000,8000,7000,6000,5000].map((ms,i)=>solve("remote"+i,i,ms,{
      sessionId:remoteSession.id,createdAt:NOW-day/2+i*1000,penalty:i===1?"DNF":"none",
    }));
    importSolveHistory({entries:defaults,sessions});restoreSessions(sessions);
    const choose = (label:string, option:string) => {
      fireEvent.click(screen.getByLabelText(label));
      fireEvent.click(screen.getByRole("option", {name:option}));
    };
    const defaultChart = [
      {solve:1,seconds:24,ao5:null},
      {solve:2,seconds:22,ao5:26},
      {solve:3,seconds:20,ao5:24},
    ];
    const remoteChart = [
      {solve:1,seconds:10,ao5:null},
      {solve:2,seconds:null,ao5:null},
      {solve:3,seconds:8,ao5:null},
      {solve:4,seconds:7,ao5:null},
      {solve:5,seconds:6,ao5:8.33},
      {solve:6,seconds:5,ao5:7},
    ];
    const first=render(<LanguageProvider><History/></LanguageProvider>);
    choose("Filter by session","Default");
    choose("Time range","Last 7 days");
    expect(trend.points).toEqual(defaultChart);
    expect(screen.getByRole("button",{name:"Valid solves3/3"})).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:/Record journey/}));
    expect(within(screen.getByRole("region",{name:"Record journey"})).getByText("Broke your single record 2 times and ao5 0 times")).toBeTruthy();
    act(()=>applyCfopCloudState({...createCfopCloudState(),timer:[...defaults,...remote],sessions:[...sessions,remoteSession]}));
    const raw=localStorage.getItem("cfop-solve-history-v1");
    expect(readSolveHistory()).toHaveLength(12);
    // The dropdown's Default cohort must exclude the now-known remote session.
    expect(trend.points).toEqual(defaultChart);
    expect(screen.getByRole("button",{name:"Valid solves3/3"})).toBeTruthy();
    choose("Filter by session",remoteSession.name);
    expect(trend.points).toEqual(remoteChart);
    expect(screen.getByRole("button",{name:"Valid solves5/6"})).toBeTruthy();
    expect(within(screen.getByRole("region",{name:"Record journey"})).getByText("Broke your single record 4 times and ao5 1 times")).toBeTruthy();
    first.unmount();
    render(<LanguageProvider><History/></LanguageProvider>);
    expect(trend.points).toEqual(remoteChart);
    expect(screen.getByRole("button",{name:"Valid solves5/6"})).toBeTruthy();
    choose("Filter by session","Default");
    expect(trend.points).toEqual(defaultChart);
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
  });

  it("keeps the restored default filter owner-local and keeps unknown legacy IDs in the existing default fallback",()=> {
    localStorage.setItem(ACCOUNT_OWNER_KEY,"7");
    importSolveHistory({entries:[solve("old-account",0,18000)],sessions});
    restoreSessions(sessions);
    const choose = (label:string, option:string) => {
      fireEvent.click(screen.getByLabelText(label));
      fireEvent.click(screen.getByRole("option",{name:option}));
    };
    const old=render(<LanguageProvider><History/></LanguageProvider>);
    choose("Filter by session","Default");
    choose("Time range","Last 7 days");
    expect(trend.points).toEqual([{solve:1,seconds:18,ao5:null}]);
    // Production CfopCloudSync calls location.reload after a successful real owner swap.
    act(()=>expect(adoptAccountData(8)).toBe("switched"));
    old.unmount();
    const ownSession:SolveSession={id:"owner8",name:"New account session",kind:"normal",eventId:"333",createdAt:NOW-200000};
    const own=[solve("legacy",0,13000,{sessionId:"unknown-legacy"}),solve("new-account",1,9000,{sessionId:ownSession.id})];
    applyCfopCloudState({...createCfopCloudState(),timer:own,sessions:[ownSession]});
    const raw=localStorage.getItem("cfop-solve-history-v1");
    render(<LanguageProvider><History/></LanguageProvider>);
    expect(trend.points).toEqual([{solve:1,seconds:13,ao5:null}]);
    expect(screen.getByRole("button",{name:"Valid solves1/1"})).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Filter by session"));
    expect(screen.queryByRole("option",{name:"a"})).toBeNull();
    fireEvent.click(screen.getByRole("option",{name:ownSession.name}));
    expect(trend.points).toEqual([{solve:1,seconds:9,ao5:null}]);
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
    expect(readSolveHistory().map(row=>row.id)).toEqual(["new-account","legacy"]);
    expect(JSON.parse(localStorage.getItem("cfop-stash:7:cfop-solve-history-v1")??"[]")).toEqual([expect.objectContaining({id:"old-account"})]);
  });
});
