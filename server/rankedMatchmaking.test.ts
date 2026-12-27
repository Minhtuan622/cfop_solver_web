import {describe,it,expect} from "vitest";
import {planRankedPairs,decideRankedReservation,matchmakingBand,type MatchmakingSnapshot,type ReservationRecord} from "./services/rankedMatchmaking";
const now=1_800_000_000_000;
function fixture(n=4):MatchmakingSnapshot{
 const ids=Array.from({length:n},(_,i)=>i+1);
 return {complete:true,now,season:{id:"pilot",startsAt:now-300_000,endsAt:now+600_000},queue:ids.map(accountId=>({accountId,requestId:"q"+accountId,generation:1,seasonId:"pilot",enqueuedAt:now-60_000+accountId*1000,expiresAt:now+200_000,state:"queued",reservationId:null})),ratings:ids.map(accountId=>({accountId,seasonId:"pilot",rating:1500,revision:0})),availability:ids.map(accountId=>({accountId,eligible:true,activePlayerRoomId:null,activeRankedTicketId:null,cooldownUntil:0})),activity:[],blocks:[]};
}
function pending(){const s=fixture(2),p=planRankedPairs(s)[0]; const snap:MatchmakingSnapshot={...s,queue:s.queue.map(x=>({...x,state:"reserved",reservationId:p.id})),activity:[{reservationId:p.id,accountIds:[1,2],state:"held",createdAt:now,playedAt:null}]};const record:ReservationRecord={proposal:p,state:"pending",acceptances:[],ticketId:null};return {snap,record};}
describe("ranked matchmaking",()=>{
 it("FIFO deterministic across input order and disjoint seats",()=>{const s=fixture();const plans=planRankedPairs(s);expect(plans.map(p=>p.seats.map(x=>x.accountId))).toEqual([[1,2],[3,4]]);expect(planRankedPairs({...s,queue:[...s.queue].reverse(),ratings:[...s.ratings].reverse()})).toEqual(plans);});
 it("mutual widening, oldest compatible not forced mismatch",()=>{const s=fixture();const ratings=s.ratings.map(x=>({...x,rating:[1500,2000,1510,2010][x.accountId-1]}));expect(planRankedPairs({...s,ratings}).map(p=>p.seats.map(x=>x.accountId))).toEqual([[1,3],[2,4]]);expect(matchmakingBand(0)).toBe(100);expect(matchmakingBand(999999)).toBe(400);});
 it("fails closed on incomplete, duplicate, missing rating, expired and blocked queue",()=>{const s=fixture(2);for(const snap of [{...s,complete:false},{...s,queue:[...s.queue,s.queue[0]]},{...s,ratings:s.ratings.slice(1)},{...s,queue:s.queue.map(x=>({...x,expiresAt:now}))},{...s,blocks:[{blockerId:2,blockedId:1}]}])expect(planRankedPairs(snap)).toEqual([]);});
 it("active holds and pair cap/cooldown prevent pairing",()=>{const s=fixture(2);expect(planRankedPairs({...s,activity:[{reservationId:"held",accountIds:[1,3],state:"held",createdAt:now-100000,playedAt:null}]})).toEqual([]);expect(planRankedPairs({...s,activity:[{reservationId:"released",accountIds:[1,2],state:"released",createdAt:now-500,playedAt:null}]})).toEqual([]);expect(planRankedPairs({...s,activity:[0,1,2].map(i=>({reservationId:"p"+i,accountIds:[1,2],state:"played",createdAt:now-200000-i*1000,playedAt:now-100000-i*1000}))})).toEqual([]);});
 it("requires both exact authenticated accepts and repeats are stable",()=>{const {snap,record}=pending();expect(decideRankedReservation(record,snap,{type:"accept",actorAccountId:99})).toEqual({type:"forbidden"});const first=decideRankedReservation(record,snap,{type:"accept",actorAccountId:1});if(first.type!=="accepted")throw Error();const next={...record,acceptances:first.acceptances};expect(decideRankedReservation(next,snap,{type:"accept",actorAccountId:1})).toEqual(first);expect(decideRankedReservation(next,snap,{type:"accept",actorAccountId:2})).toMatchObject({type:"ticket-ready",idempotencyKey:record.proposal.id});});
 it("stale generation, late acceptance, changed block/revision reject",()=>{const {snap,record}=pending();for(const changed of [{...snap,queue:snap.queue.map(x=>({...x,generation:2}))},{...snap,blocks:[{blockerId:1,blockedId:2}]},{...snap,ratings:snap.ratings.map(x=>({...x,revision:1}))}])expect(decideRankedReservation(record,changed,{type:"accept",actorAccountId:1})).toMatchObject({type:"release",reason:"changed"});expect(decideRankedReservation(record,{...snap,now:record.proposal.acceptBy},{type:"accept",actorAccountId:1})).toMatchObject({type:"release",reason:"expired"});});
 it("cancel/partial snapshot never promises blind requeue",()=>{const {snap,record}=pending();expect(decideRankedReservation(record,{...snap,complete:false},{type:"cancel",actorAccountId:1})).toMatchObject({type:"release",reason:"cancelled",requeueNeedsValidation:true,requeue:[{accountId:2}]});});
 it("unknown runtime commands cannot count as either participant's consent",()=>{
  const {snap,record}=pending();
  const first=decideRankedReservation(record,snap,{type:"accept",actorAccountId:1});
  if(first.type!=="accepted")throw Error("fixture missing first consent");
  const malformed={type:"unknown",actorAccountId:2} as unknown as Parameters<typeof decideRankedReservation>[2];
  expect(decideRankedReservation(record,snap,malformed)).toEqual({type:"invalid"});
  expect(decideRankedReservation({...record,acceptances:first.acceptances},snap,malformed)).toEqual({type:"invalid"});
 });

});
