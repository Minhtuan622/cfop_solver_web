import { CFOP_CATALOG } from "@/features/cfop/lib/cfopCatalog";
import { invertAlgorithm, parseFastMoves } from "@/lib/fastCube";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { deriveMarks, marksToSplits } from "@/features/timer/lib/solveMarks";

export const NOW = 1_800_000_000_000;
export const catalog = {
  oll: CFOP_CATALOG.filter(item => item.family === "oll"),
  pll: CFOP_CATALOG.filter(item => item.family === "pll"),
  f2l: CFOP_CATALOG.filter(item => item.family === "f2l"),
};
export const algo = (id: string) => CFOP_CATALOG.find(item=>item.id===id)!.algorithm;
export function fixture(id:string, last="F2L-04-BL", slow=false):SolveHistoryEntry {
  const solution=parseFastMoves(["F R D", algo("F2L-04"), algo("F2L-04-FL"), algo("F2L-03-BR"), algo(last), algo("OLL-26"), algo("PLL-T")].join(" ")).join(" ");
  const input=invertAlgorithm(solution), moves=solution.split(" ");
  const marks=deriveMarks(input,moves)!;
  let ms=0;
  const moveTimes=moves.map((_,i)=>i===0?0:(ms+=slow&&i>=marks.pairs[2]&&i<marks.pairs[3]?600:100));
  return { id, createdAt:NOW-1000, elapsedMs:ms, inspectionMs:0,input,inputKind:"scramble",solution,moves:moves.length,
    note:"",tags:[],penalty:"none",source:"smartcube",eventId:"333",moveTimes,phaseSplits:marksToSplits(marks,moveTimes) };
}


export function f2lEntries(now=NOW) {
  return [
    ...Array.from({length:3},(_,i)=>fixture("target"+i,"F2L-04-BL",true)),
    ...Array.from({length:3},(_,i)=>fixture("peerA"+i,"F2L-01-BL")),
    ...Array.from({length:3},(_,i)=>fixture("peerB"+i,"F2L-05-BL")),
  ].map(entry=>({...entry,createdAt:now-1000}));
}

/** Insert an actual undo/reinsert loop after the first completed slot; the
 * scramble and final solved state remain unchanged. */
export function repeatedPlacement():SolveHistoryEntry {
  const original=fixture("repeat");
  const moves=original.solution.split(" ");
  const marks=deriveMarks(original.input,moves)!;
  const segment=moves.slice(marks.cross,marks.pairs[0]).join(" ");
  const loop=parseFastMoves([invertAlgorithm(segment),segment].join(" "));
  moves.splice(marks.pairs[0],0,...loop);
  const moveTimes=moves.map((_,i)=>i*100);
  const updatedMarks=deriveMarks(original.input,moves)!;
  return {...original,solution:moves.join(" "),moves:moves.length,moveTimes,elapsedMs:moveTimes.at(-1)!,
    phaseSplits:marksToSplits(updatedMarks,moveTimes)};
}
