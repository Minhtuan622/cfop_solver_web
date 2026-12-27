import { describe, expect, it } from "vitest";
import { invertAlgorithm, stateFromScramble } from "@/lib/fastCube";
import { solvedPairSlots } from "@/features/timer/lib/solveMarks";
import { buildCoachCaseInsights, verifiedCoachTrace } from "./coachCaseInsights";
import { analyzeF2LTrace, identifyLastPairCase, summarizeF2LInsights, type F2LTraceSample } from "./coachF2LInsights";

import { NOW, catalog, algo, fixture, f2lEntries, repeatedPlacement } from "./coachF2LInsights.fixtures";

describe("F2L last-slot real cube evidence",()=>{
  it("matches a unique real catalog case on the complete cube state, not target-mask guessing",()=>{
    const state=stateFromScramble(invertAlgorithm(algo("F2L-04-BL")));
    expect(solvedPairSlots(state)).toEqual(["FR","FL","BR"]);
    expect(identifyLastPairCase(state,"BL",catalog.f2l)).toBe("F2L-04-BL");
    expect(identifyLastPairCase(state,"BR",catalog.f2l)).toBeNull();
    const fraudulent=[...catalog.f2l.filter(item=>item.id==="F2L-04-BL"),{id:"F2L-05-BL",name:"ambiguous",group:"BL",algorithm:algo("F2L-04-BL")}];
    expect(identifyLastPairCase(state,"BL",fraudulent)).toBeNull();
  });
  it("derives four distinct ordered placement times and the actual last-slot case from a real trace",()=>{
    const entry=fixture("one");
    const verified=verifiedCoachTrace(entry)!;
    expect(verified).toBeTruthy();
    expect(analyzeF2LTrace(entry,verified,catalog.f2l)).toMatchObject({lastCase:{id:"F2L-04-BL",slot:"BL"}});
  });
});

it("routes only uniquely verified last-slot cases with repeated own and same-slot peer evidence",()=>{
  const entries=f2lEntries();
  const result=buildCoachCaseInsights(entries,[],NOW,catalog);
  expect(result.f2l).toMatchObject({orderedTraces:9,identifiedTraces:9,priorities:expect.arrayContaining([expect.objectContaining({id:"F2L-04-BL",slot:"BL",samples:3,peerSamples:6,peerCases:2})])});
});

it("does not turn an ambiguous catalog or missing/repeated placement into positive case evidence",()=>{
  const entry=fixture("one");
  const trace=verifiedCoachTrace(entry)!;
  const repeated=repeatedPlacement();
  const verifiedRepeated=verifiedCoachTrace(repeated);
  expect(verifiedRepeated).toBeTruthy();
  const repeatSample=analyzeF2LTrace(repeated,verifiedRepeated!,catalog.f2l);
  // An undo/re-insertion of the same completed slot is not a fifth pair;
  // its time belongs to the next actual placement interval as rework.
  expect(repeatSample?.pairMs).toEqual([300,900,300,300]);
  expect(repeatSample?.lastCase).toEqual({id:"F2L-04-BL",slot:"BL"});
  const duplicate={...trace,marks:{...trace.marks,pairs:[trace.marks.pairs[0],trace.marks.pairs[0],trace.marks.pairs[2],trace.marks.pairs[3]] as [number,number,number,number]}};
  expect(analyzeF2LTrace(entry,duplicate,catalog.f2l)).toBeNull();
  const result=buildCoachCaseInsights([{...entry,source:"video"},{...entry,id:"manual",source:"manual"},{...entry,id:"invalid",moveTimes:[]}],[],NOW,catalog);
  expect(result.f2l).toMatchObject({orderedTraces:0,identifiedTraces:0,mediansMs:null,priorities:[]});
});

it("requires actual comparable ordered traces, and does not use other slot durations as case peers",()=>{
  const group=(id:string,slot:"BL"|"FR",ms:number,n:number):F2LTraceSample[]=>Array.from({length:n},()=>({pairMs:[400,500,600,ms],lastCase:{id,slot}}));
  const target=group("F2L-04-BL","BL",2000,3);
  expect(summarizeF2LInsights(3,target).mediansMs).toBeNull();
  const otherSlot=[...group("F2L-03","FR",500,3),...group("F2L-02","FR",600,3)];
  expect(summarizeF2LInsights(9,[...target,...otherSlot])).toMatchObject({orderedTraces:9,comparableCases:0,priorities:[]});
  expect(summarizeF2LInsights(9,[...target,...group("F2L-03-BL","BL",500,3),...group("F2L-02-BL","BL",600,3)])).toMatchObject({mediansMs:[400,500,600,600],priorities:[expect.objectContaining({id:"F2L-04-BL",peerMedianMs:550})]});
});
