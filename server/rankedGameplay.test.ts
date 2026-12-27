import {describe,it,expect} from "vitest";
import {decideRankedPlay,canonicalRankedPenalty,type RankedPlaySnapshot,type RankedPlayDecision,type RankedPlayCommand} from "./services/rankedGameplay";
import {RANKED_RULES,assessRankedMatch} from "./services/rankedCompetition";
const T=1_800_000_000_000,ticketId="ticket";
const base=():RankedPlaySnapshot=>({now:T,season:{id:"pilot",startsAt:T-1000,endsAt:T+600000},ticket:{id:ticketId,origin:"matchmaker",rules:RANKED_RULES,seasonId:"pilot",roomId:11,accountIds:[1,2],createdAt:T,finalizedAt:null},room:{id:11,eventId:"333",format:"best_of_3",status:"waiting",maxPlayers:2,currentRound:0},members:[{accountId:1,role:"player"},{accountId:2,role:"player"}],rounds:[],results:[],voided:null});
const open=(n=0,scramble="R U F"):RankedPlayCommand=>({type:"open",ticketId,expectedCurrentRound:n,scramble});
const submit=(a:number,n=1,elapsedMs=10000):RankedPlayCommand=>({type:"submit",ticketId,actorAccountId:a,roundId:50+n,sequence:n,elapsedMs,inspectionMs:0,penalty:"none"});
const expire=(n=1,roundId:number|null=51):RankedPlayCommand=>({type:"expire",ticketId,expectedCurrentRound:n,expectedRoundId:roundId});
function apply(s:RankedPlaySnapshot,d:RankedPlayDecision):RankedPlaySnapshot{
 if(d.type==="open-round")return {...s,room:{...s.room,status:"active",currentRound:d.sequence},rounds:[...s.rounds,{id:50+d.sequence,roomId:11,sequence:d.sequence,scramble:d.scramble,status:"active",startedAt:d.startedAt,completedAt:null}]};
 if(d.type==="record-result")return {...s,results:[...s.results,d.result],rounds:s.rounds.map(x=>x.id===d.result.roundId&&d.closeRoundAt!==null?{...x,status:"finished",completedAt:d.closeRoundAt}:x),room:{...s.room,status:d.finishGameplay?"finished":"active"}};
 if(d.type==="void-unrated")return {...s,voided:d.record,rounds:s.rounds.map(x=>x.id===d.record.roundId?{...x,status:"finished",completedAt:d.closeRoundAt}:x),room:{...s.room,status:"finished"}};
 throw Error("not a write");
}
const opened=()=>apply(base(),decideRankedPlay(base(),open()));
describe("ranked gameplay",()=>{
 it("server opens one canonical common scramble and retry never replaces it",()=>{const s=opened();expect(decideRankedPlay(s,open(0,"F U2"))).toEqual({type:"existing-round",roundId:51,sequence:1});expect(decideRankedPlay(s,open(1,"F U2"))).toEqual({type:"wait"});expect(decideRankedPlay(base(),open(0,"x M"))).toEqual({type:"invalid"});});
 it("both submits required; unauthorized/stale/conflict rejected; exact retry stable",()=>{const s={...opened(),now:T+15000};expect(decideRankedPlay(s,submit(3))).toEqual({type:"forbidden"});expect(decideRankedPlay(s,submit(1,2))).toEqual({type:"stale"});const d=decideRankedPlay(s,submit(1));expect(d).toMatchObject({type:"record-result",closeRoundAt:null});const a=apply(s,d);expect(decideRankedPlay(a,submit(1))).toMatchObject({type:"existing-result"});expect(decideRankedPlay(a,submit(1,1,11000))).toEqual({type:"conflict"});expect(decideRankedPlay(a,submit(2))).toMatchObject({type:"record-result",closeRoundAt:T+15000});});
 it("deadline is half-open and timeout voids without faking results",()=>{const s={...opened(),now:T+90000};expect(decideRankedPlay(s,submit(1))).toEqual({type:"timeout-required"});expect(decideRankedPlay(s,expire(0,null))).toEqual({type:"stale"});const d=decideRankedPlay(s,expire());expect(d).toMatchObject({type:"void-unrated",missingAccountIds:[1,2]});const ended=apply(s,d);expect(ended.results).toEqual([]);expect(decideRankedPlay(ended,submit(1))).toEqual({type:"closed"});});
 it("opening timeout and timestamp precision",()=>{expect(decideRankedPlay({...base(),now:T+10000},expire(0,null))).toMatchObject({type:"void-unrated",record:{reason:"start-timeout"}});const s={...base(),now:T+250,ticket:{...base().ticket!,createdAt:T+250}};expect(decideRankedPlay(s,open())).toEqual({type:"wait"});});
 it("inspection canonical, hard floor, wall-time integrity flags",()=>{expect(canonicalRankedPenalty(15001,"none")).toBe("+2");expect(canonicalRankedPenalty(17001,"+2")).toBe("DNF");const s={...opened(),now:T+10000};expect(decideRankedPlay(s,submit(1,1,999))).toEqual({type:"invalid"});expect(decideRankedPlay(s,submit(1,1,12000))).toMatchObject({type:"record-result",result:{integrityFlags:"impossible_time"}});});
 it("three rounds only, unfinalized ticket never rated",()=>{let s=base();for(let i=1;i<=3;i++){s=apply(s,decideRankedPlay(s,open(i-1,["R U F","D L U","B R2 F"][i-1])));s={...s,now:s.now+15000};s=apply(s,decideRankedPlay(s,submit(1,i,8000+i*1000)));s=apply(s,decideRankedPlay(s,submit(2,i,9000+i*1000)));}expect(s.room.status).toBe("finished");expect(s.results).toHaveLength(6);expect(s.ticket?.finalizedAt).toBeNull();expect(assessRankedMatch({...s,reviews:[]},s.season)).toEqual({eligible:false,reason:"unfinished"});});
 it("rejects corrupt partial write and host early finish",()=>{const s={...opened(),now:T+15000};const a=apply(s,decideRankedPlay(s,submit(1)));const d=decideRankedPlay(a,submit(2));if(d.type!=="record-result")throw Error();expect(decideRankedPlay({...a,results:[...a.results,d.result]},open(1))).toEqual({type:"invalid"});expect(decideRankedPlay({...a,room:{...a.room,status:"finished"}},submit(2))).toEqual({type:"invalid"});});
 it("rejects impossible persisted void timestamps instead of trusting early terminal state",()=>{
  const initial=base(), match=opened();
  const earlyRound:RankedPlaySnapshot={...match,now:T+1000,room:{...match.room,status:"finished"},
   rounds:match.rounds.map(r=>({...r,status:"finished",completedAt:T+1000})),
   voided:{reason:"round-timeout",at:T+1000,sequence:1,roundId:51}};
  const earlyOpen:RankedPlaySnapshot={...initial,now:T+1000,room:{...initial.room,status:"finished"},
   voided:{reason:"start-timeout",at:T+1000,sequence:0,roundId:null}};
  const earlySeason:RankedPlaySnapshot={...earlyOpen,voided:{reason:"season-ended",at:T+1000,sequence:0,roundId:null}};
  const fractional:RankedPlaySnapshot={...earlyOpen,now:T+10001,voided:{reason:"start-timeout",at:T+10001,sequence:0,roundId:null}};
  const beforeFractionalDeadline:RankedPlaySnapshot={...earlyOpen,now:T+10000,ticket:{...initial.ticket!,createdAt:T+750},
   voided:{reason:"start-timeout",at:T+10000,sequence:0,roundId:null}};
  const wronglyAfterSeason:RankedPlaySnapshot={...earlyRound,now:T+90000,season:{...match.season,endsAt:T+5000},
   rounds:match.rounds.map(r=>({...r,status:"finished",completedAt:T+90000})),
   voided:{reason:"round-timeout",at:T+90000,sequence:1,roundId:51}};
  for(const bad of [earlyRound,earlyOpen,earlySeason,fractional,beforeFractionalDeadline,wronglyAfterSeason])
   expect(decideRankedPlay(bad,expire(bad.room.currentRound,bad.voided!.roundId))).toEqual({type:"invalid"});
 });
 it("real void transitions survive persisted second precision at fractional deadlines",()=>{
  const initial:RankedPlaySnapshot={...base(),now:T+10750,ticket:{...base().ticket!,createdAt:T+750}};
  const opening=decideRankedPlay(initial,expire(0,null));
  expect(opening).toMatchObject({type:"void-unrated",record:{reason:"start-timeout",at:T+10000}});
  expect(decideRankedPlay(apply(initial,opening),open())).toEqual({type:"closed"});
  const active:RankedPlaySnapshot={...opened(),now:T+5500,season:{...base().season,endsAt:T+5500}};
  const season=decideRankedPlay(active,expire());
  expect(season).toMatchObject({type:"void-unrated",record:{reason:"season-ended",at:T+5000}});
  expect(decideRankedPlay(apply(active,season),submit(1))).toEqual({type:"closed"});
 });

 it("rejects complete-round closure delayed beyond the second stored submission",()=>{
  const initial={...opened(),now:T+15000};
  const first=apply(initial,decideRankedPlay(initial,submit(1)));
  const complete=apply(first,decideRankedPlay(first,submit(2)));
  expect(decideRankedPlay(complete,open(1,"D L U"))).toMatchObject({type:"open-round"});
  const delayed:RankedPlaySnapshot={...complete,now:T+16000,rounds:complete.rounds.map(r=>({...r,completedAt:T+16000}))};
  expect(decideRankedPlay(delayed,open(1,"D L U"))).toEqual({type:"invalid"});
 });

});
