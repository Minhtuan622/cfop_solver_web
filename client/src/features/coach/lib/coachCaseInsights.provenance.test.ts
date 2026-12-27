// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ACCOUNT_OWNER_KEY } from "@/lib/accountData";
import { validateEntrySolution } from "@/lib/entrySolution";
import { addSolveHistory, readSolveHistory, updateSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { deriveMarks, marksToSplits } from "@/features/timer/lib/solveMarks";
import { buildCoachCaseInsights } from "./coachCaseInsights";
import { catalog, fixture } from "./coachCaseInsights.fixtures";

function editedTrace() {
  const original=fixture("provenance");
  const base=original.solution.split(" ");
  const marks=deriveMarks(original.input,base)!;
  const at=marks.pairs[3];
  const recorded=[...base.slice(0,at),"R","R'",...base.slice(at)];
  const changed=[...base.slice(0,at),"L","L'",...base.slice(at)];
  const moveTimes=recorded.map((_,i)=>i*100);
  const recordedMarks=deriveMarks(original.input,recorded)!;
  const phaseSplits=marksToSplits(recordedMarks,moveTimes);
  expect(marksToSplits(deriveMarks(original.input,changed)!,moveTimes)).toEqual(phaseSplits);
  return {original:{...original,solution:recorded.join(" "),moves:recorded.length,moveTimes,elapsedMs:moveTimes.at(-1)!,phaseSplits},
    changed:changed.join(" ")};
}
const inspect=(entry:SolveHistoryEntry)=>buildCoachCaseInsights([entry],[],Date.now(),catalog);

beforeEach(()=>{localStorage.clear();localStorage.setItem(ACCOUNT_OWNER_KEY,"7");});
afterEach(()=>localStorage.clear());
describe("edited WCA Smart Cube solution evidence",()=>{
  it("validates a same-length alternate replay but never reuses actual recorded timestamps or derived marks",async()=>{
    const {original,changed}=editedTrace();
    const saved=addSolveHistory(original);
    expect(inspect(saved)).toMatchObject({verifiedTraces:1,ollSamples:1,pllSamples:1});
    // A different valid algorithm happens to have identical length and phase
    // milestone indices: replay alone cannot prove it was the recorded trace.
    expect(inspect({...saved,solution:changed})).toMatchObject({verifiedTraces:1});
    expect(changed.split(" ").length).toBe(saved.moveTimes?.length);
    const validation=await validateEntrySolution(saved,changed);
    expect(validation.ok).toBe(true);
    if(!validation.ok)throw Error("expected valid WCA replay");
    updateSolveHistory(saved.id,{solution:validation.normalized,moves:validation.moveCount});
    const edited=readSolveHistory()[0]!;
    expect(edited).toMatchObject({id:saved.id,createdAt:saved.createdAt,elapsedMs:saved.elapsedMs,source:"smartcube",solution:changed,phaseSplits:[]});
    expect(edited.moveTimes).toBeUndefined();
    expect(inspect(edited)).toMatchObject({candidates:0,verifiedTraces:0});
    expect(localStorage.getItem(ACCOUNT_OWNER_KEY)).toBe("7");
  });

  it("preserves evidence on unchanged normalized solution and unrelated edits, invalidates changed scramble",async()=>{
    const {original}=editedTrace();
    const saved=addSolveHistory(original);
    const normalized=await validateEntrySolution(saved,saved.solution.replaceAll(" ","   "));
    if(!normalized.ok)throw Error("expected same WCA solution");
    updateSolveHistory(saved.id,{solution:normalized.normalized,note:"note",tags:["test"],penalty:"+2",moves:normalized.moveCount,input:saved.input.replaceAll(" ","  ")});
    const same=readSolveHistory()[0]!;
    expect(same.moveTimes).toEqual(saved.moveTimes);
    expect(same.phaseSplits).toEqual(saved.phaseSplits);
    expect(same.note).toBe("note");
    updateSolveHistory(saved.id,{input:"R U",penalty:"none"});
    expect(readSolveHistory()[0]).toMatchObject({elapsedMs:saved.elapsedMs,source:"smartcube",phaseSplits:[]});
    expect(readSolveHistory()[0]?.moveTimes).toBeUndefined();
  });

  it("preserves independent manually timed phase data and respects source-specific held orientation",async()=>{
    const {original}=editedTrace();
    const manual=addSolveHistory({...original,source:"manual",moveTimes:undefined});
    updateSolveHistory(manual.id,{solution:"D' L'"});
    expect(readSolveHistory()[0]?.phaseSplits).toEqual(manual.phaseSplits);
    const example={...manual,input:"R U",solution:""};
    expect((await validateEntrySolution(example,"U' R'")).ok).toBe(false);
    expect((await validateEntrySolution(example,"D' L'")).ok).toBe(true);
    expect((await validateEntrySolution({...example,source:"smartcube"},"U' R'")).ok).toBe(true);
  });
});
