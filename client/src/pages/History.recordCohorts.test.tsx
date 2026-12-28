import { cleanup,fireEvent,render,screen,within } from "@testing-library/react";
import { afterEach,beforeEach,describe,expect,it,vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { importSolveHistory,readSolveHistory,type SolveHistoryEntry } from "@/lib/solveHistory";
import { restoreSessions,type SolveSession } from "@/lib/solveSessions";
import { averagesAt } from "@/features/history/lib/averagesAt";
import History from "./History";

// Plot pixels are unrelated to this evidence; keep the real rows, detail
// average and RecordJourney summary, while avoiding chart geometry in jsdom.
vi.mock("@/features/history/components/lazyPlots",()=>({RecordPlot:()=>null,TrendPlot:()=>null,PhasePlot:()=>null}));
const NOW=Date.UTC(2026,11,28,12);
const sessions:SolveSession[]=["a","b"].map(id=>({id,name:id,kind:"normal",eventId:"333",createdAt:NOW-1000000}));
const solve=(id:string,index:number,elapsedMs:number,patch:Partial<SolveHistoryEntry>={}):SolveHistoryEntry=>({
  id,createdAt:NOW-60000+index*1000,elapsedMs,inspectionMs:0,input:"R U",inputKind:"scramble",
  source:"manual",eventId:"333",penalty:"none",moves:0,solution:"",note:"",tags:[],phaseSplits:[],...patch,
});
beforeEach(()=>{
  localStorage.clear();localStorage.setItem("cfop-language","en");vi.spyOn(Date,"now").mockReturnValue(NOW);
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
    const list=within(screen.getByRole("region",{name:/Solve list/}));
    expect.soft(list.queryAllByText("PB ao5")).toHaveLength(0);
    const row=list.getByRole("button",{name:/15\.00/});fireEvent.click(row);
    const detail=screen.getByRole("dialog",{name:"Solve details"});
    expect(within(detail).queryByText(/Ao5 in session at this solve/)).toBeNull();
    fireEvent.click(within(detail).getByRole("button",{name:"Close details"}));
    fireEvent.click(screen.getByRole("button",{name:/Record journey/}));
    const journey=within(screen.getByRole("region",{name:"Record journey"}));
    expect.soft(journey.getByText(/Broke your single record/).textContent).toBe("Broke your single record 5 times and ao5 0 times");
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
  });
});
