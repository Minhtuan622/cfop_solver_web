import { describe,expect,it } from "vitest";
import { buildWeeklyPlan,type WeeklyCycle } from "./coachWeeklyPlan";
import { buildCoachAnalysis, type CoachAnalysis } from "./coachAnalysis";
import type { CoachDrillProgress } from "./coachDrillCycle";
import type { CoachCaseInsights } from "./coachCaseInsights";
import type { CoachGoalWeek } from "./coachGoals";

const empty=buildCoachAnalysis([],[],1_800_000_000_000);
const analysis=(recommendation:CoachAnalysis["recommendation"],changes:Partial<CoachAnalysis>={}):CoachAnalysis=>({...empty,recommendation,...changes});
const progress=(changes:Partial<CoachDrillProgress>={}):CoachDrillProgress=>({
  practiceAttempts:4,practiceValid:3,beforeValid:5,afterValid:0,beforeMeanMs:10000,afterMeanMs:null,beforePhaseCount:5,afterPhaseCount:0,
  phaseCounts:{manual:{before:5,after:0},smartcube:{before:0,after:0}},phaseComparison:null,phaseComparisons:[],...changes,
});
const cycle=(changes:Partial<WeeklyCycle>={}):WeeklyCycle=>({phase:"f2l",startedAt:1,remeasureAt:null,progress:progress(),...changes});
const caseInsights:CoachCaseInsights={candidates:10,verifiedTraces:10,ollSamples:10,pllSamples:10,comparableCases:1,priorities:[
  {family:"oll",id:"OLL-26",name:"OLL 26",medianMs:2000,peerMedianMs:1000,samples:3,peerSamples:5,peerCases:2},
],f2l:{verifiedTraces:10,orderedTraces:9,identifiedTraces:8,mediansMs:[300,300,300,800],comparableCases:1,priorities:[
  {id:"F2L-04-BL",slot:"BL",medianMs:1800,peerMedianMs:600,samples:3,peerSamples:5,peerCases:2},
]}};

describe("weekly deterministic action selection",()=>{
  it("uses actual remaining evidence before phase/case or arbitrary speed goals",()=>{
    expect(buildWeeklyPlan(analysis("oll"),[cycle()],null,caseInsights).action).toEqual({kind:"practice",phase:"f2l",remaining:7});
    expect(buildWeeklyPlan(analysis("collect",{validCount:2}),[],null,null).action).toEqual({kind:"collect",remaining:3});
    expect(buildWeeklyPlan(analysis("measure",{phaseSampleCount:4}),[],null,caseInsights).action).toEqual({kind:"measure",remaining:1});
    expect(buildWeeklyPlan(analysis("penalty"),[],null,caseInsights).action).toEqual({kind:"penalty"});
  });
  it("ranks active comparable remeasurement above another active practice cycle and does not mix methods",()=>{
    const cross=cycle({phase:"cross",startedAt:2,remeasureAt:3,progress:progress({practiceValid:10,afterValid:5,afterPhaseCount:5,
      phaseCounts:{manual:{before:5,after:2},smartcube:{before:0,after:3}}})});
    expect(buildWeeklyPlan(analysis("f2l"),[cycle(),cross],null,caseInsights).action).toEqual({kind:"remeasure",phase:"cross",method:"manual",remaining:3,started:true});
    const ready=cycle({progress:progress({practiceValid:10})});
    expect(buildWeeklyPlan(analysis("f2l"),[ready],null,null).action).toEqual({kind:"remeasure",phase:"f2l",method:"manual",remaining:5,started:false});
  });
  it("does not ask for additional after-samples when earlier baseline is missing/mixed, even if total is enough",()=>{
    const mixed=cycle({progress:progress({practiceValid:10,beforePhaseCount:8,phaseCounts:{manual:{before:4,after:5},smartcube:{before:4,after:5}}})});
    expect(buildWeeklyPlan(analysis("f2l"),[mixed],null,caseInsights).action).toEqual({kind:"recover",phase:"f2l",remaining:5});
    const comparison = {method:"manual" as const,beforeMs:2000,afterMs:1000,beforeCount:5,afterCount:5};
    const complete=cycle({remeasureAt:3,progress:progress({practiceValid:10,phaseComparison:comparison,phaseComparisons:[comparison]})});
    expect(buildWeeklyPlan(analysis("f2l"),[complete],null,null).action).toEqual({kind:"review",phase:"f2l"});
  });
  it("suggests only verified matching-family case evidence; weekly goal is independent of drill count",()=>{
    expect(buildWeeklyPlan(analysis("pll"),[],null,caseInsights).action).toEqual({kind:"focus",phase:"pll"});
    expect(buildWeeklyPlan(analysis("oll"),[],null,caseInsights).action).toEqual({kind:"focus",phase:"oll",caseId:"OLL-26"});
    const recent:CoachGoalWeek={attemptCount:7,validCount:5,underCount:4,meanMs:14000,hitRate:4/7,enoughAttempts:false,met:false};
    expect(buildWeeklyPlan(analysis("f2l"),[],{target:15000,recent},caseInsights)).toEqual({action:{kind:"focus",phase:"f2l",caseId:"F2L-04-BL"},goal:{target:15000,remaining:3,met:false}});
    expect(buildWeeklyPlan(analysis("f2l"),[],{target:15000,recent:{...recent,attemptCount:10,met:true}},null).goal).toEqual({target:15000,remaining:0,met:true});
  });
});
