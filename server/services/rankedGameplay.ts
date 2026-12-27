import { competitionIntegrityFlags, isBelowHardFloor, serializeIntegrityFlags } from "./competitionIntegrity";
import { RANKED_ROUND_COUNT, RANKED_RULES, RANKED_WALL_TIME_TOLERANCE_MS, type RankedMatchSnapshot, type RankedResultSnapshot, type RankedSeason } from "./rankedCompetition";

/** Internal pilot only, 3 × (10s opening + 90s round) = five minutes. */
export const RANKED_PLAY_POLICY={version:"333-ranked-play-v1",roundWindowMs:90_000,openWindowMs:10_000} as const;
type VoidRecord={reason:"start-timeout"|"round-timeout"|"season-ended";at:number;sequence:number;roundId:number|null};
export type RankedPlaySnapshot=Omit<RankedMatchSnapshot,"reviews">&{now:number;season:RankedSeason;voided:VoidRecord|null};
type Values=Pick<RankedResultSnapshot,"elapsedMs"|"inspectionMs"|"penalty">;
export type RankedPlayCommand={type:"open";ticketId:string;expectedCurrentRound:number;scramble:string}|({type:"submit";ticketId:string;actorAccountId:number;roundId:number;sequence:number}&Values)|{type:"expire";ticketId:string;expectedCurrentRound:number;expectedRoundId:number|null};
export type RankedPlayDecision={type:"invalid"|"forbidden"|"stale"|"conflict"|"closed"|"wait"|"timeout-required"}|{type:"existing-round";roundId:number;sequence:number}|{type:"existing-result";result:RankedResultSnapshot}|{type:"open-round";sequence:number;scramble:string;startedAt:number;deadline:number}|{type:"record-result";result:RankedResultSnapshot;closeRoundAt:number|null;finishGameplay:boolean}|{type:"void-unrated";record:VoidRecord;closeRoundAt:number|null;missingAccountIds:readonly number[]};
const P=RANKED_PLAY_POLICY;
const epoch=(x:number|Date|null)=>x instanceof Date?x.getTime():x??NaN;
const time=(x:number)=>Number.isSafeInteger(x)&&x>=0&&x<=8_640_000_000_000_000;
const id=(x:number)=>Number.isSafeInteger(x)&&x>0;
const token=(x:string)=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,80}$/.test(x);
const normalize=(x:string)=>x.trim().replace(/\s+/g," ");
const validScramble=(x:string)=>typeof x==="string"&&x.length<=255&&/^(?:[URFDLB](?:2|')?)(?: [URFDLB](?:2|')?)*$/.test(normalize(x));
const key=(roundId:number,accountId:number)=>roundId+":"+accountId;
function validValues(x:Values){return Number.isSafeInteger(x.elapsedMs)&&x.elapsedMs>=250&&x.elapsedMs<=3_600_000&&Number.isSafeInteger(x.inspectionMs)&&x.inspectionMs>=0&&x.inspectionMs<=60_000&&["none","+2","DNF"].includes(x.penalty);}
export function canonicalRankedPenalty(ms:number,penalty:Values["penalty"]):Values["penalty"]{return penalty==="DNF"||ms>17_000?"DNF":penalty==="+2"||ms>15_000?"+2":"none";}
/** A persisted terminal marker must be one that the deadline planner could
 * actually have issued. SQL timestamps have second precision, so a fractional
 * opening/season boundary may legitimately be recorded in the preceding part
 * of that second; the authoritative snapshot clock still must have reached it.
 */
function validVoidTime(voided:VoidRecord,prior:number,lastStartedAt:number|null,now:number,seasonEnd:number):boolean {
 const at=voided.at;
 if(!time(at)||at%1000!==0||at>now)return false;
 if(voided.reason==="season-ended")return now>=seasonEnd&&at>=Math.floor(seasonEnd/1000)*1000;
 if(voided.reason==="round-timeout")return lastStartedAt!==null&&at>=lastStartedAt+P.roundWindowMs&&at<seasonEnd;
 if(voided.reason==="start-timeout"){
  const deadline=prior+P.openWindowMs;
  return deadline<seasonEnd&&now>=deadline&&at>=Math.floor(deadline/1000)*1000&&at<seasonEnd;
 }
 return false;
}
function valid(s:RankedPlaySnapshot){
 const {ticket:t,room:r,season,now,members,results,voided}=s, rounds=[...s.rounds].sort((a,b)=>a.sequence-b.sequence);
 const start=epoch(season.startsAt),end=epoch(season.endsAt);
 if(!t||t.origin!=="matchmaker"||t.rules!==RANKED_RULES||!token(t.id)||!token(season.id)||t.seasonId!==season.id||!time(start)||!time(end)||end<=start||!time(now)||!time(epoch(t.createdAt))||epoch(t.createdAt)<start||epoch(t.createdAt)>=end||epoch(t.createdAt)>now||!id(t.roomId)||r.id!==t.roomId||t.accountIds.length!==2||!t.accountIds.every(id)||t.accountIds[0]>=t.accountIds[1]||
 r.eventId!=="333"||r.format!=="best_of_3"||r.maxPlayers!==2||!Number.isSafeInteger(r.currentRound)||r.currentRound<0||r.currentRound>RANKED_ROUND_COUNT||rounds.length!==r.currentRound||results.length>6||members.length!==2||members.some(m=>m.role!=="player"||m.removedAt!=null)||!t.accountIds.every(n=>members.filter(m=>m.accountId===n).length===1))return null;
 if(new Set(rounds.map(x=>x.id)).size!==rounds.length||rounds.some(x=>!validScramble(x.scramble))||new Set(rounds.map(x=>normalize(x.scramble))).size!==rounds.length)return null;
 let prior=epoch(t.createdAt);
 for(const [i,x] of rounds.entries()){
  const a=epoch(x.startedAt),b=epoch(x.completedAt);
  if(!id(x.id)||x.roomId!==r.id||x.sequence!==i+1||!time(a)||a%1000!==0||a<prior||a>=prior+P.openWindowMs||a>=end||a>now)return null;
  if(x.status==="active"){if(i!==rounds.length-1||x.completedAt!==null)return null;}
  else{if(x.status!=="finished"||!time(b)||b%1000!==0||b<a||b>now)return null;prior=b;}
 }
 const stored=new Map<string,RankedResultSnapshot>();
 for(const x of results){
  const round=rounds.find(y=>y.id===x.roundId),at=epoch(x.submittedAt),k=key(x.roundId,x.accountId);
  if(!round||!t.accountIds.includes(x.accountId)||stored.has(k)||!validValues(x)||canonicalRankedPenalty(x.inspectionMs,x.penalty)!==x.penalty||(x.penalty!=="DNF"&&isBelowHardFloor("333",x.elapsedMs))||!time(at)||at%1000!==0||at<epoch(round.startedAt)||at>now||at>=end||at>=epoch(round.startedAt)+P.roundWindowMs||(round.completedAt!==null&&at>epoch(round.completedAt))||typeof x.integrityFlags!=="string"||x.integrityFlags.length>80||x.multiBlindAttempted!=null||x.multiBlindSolved!=null||x.multiBlindScore!=null)return null;
  stored.set(k,x);
 }
 const count=(n:number)=>t.accountIds.filter(a=>stored.has(key(n,a))).length;
 const last=rounds.at(-1),active=last?.status==="active"?last:null;
 for(const x of rounds){
  const n=count(x.id);
  if(x.status==="active"&&n===2||x.status==="finished"&&n!==2&&!(x===last&&voided?.roundId===x.id))return null;
  if(n===2){
   // Two results and closure are one atomic commit. Delayed closure is
   // corrupt evidence, not a repair-by-guessing instruction.
   const latest=Math.max(...t.accountIds.map(a=>epoch(stored.get(key(x.id,a))!.submittedAt)));
   if(x.completedAt===null||epoch(x.completedAt)!==latest||latest>=end||latest>=epoch(x.startedAt)+P.roundWindowMs)return null;
  }
 }
 if(voided){if(r.status!=="finished"||active||t.finalizedAt!==null||voided.at<prior||!validVoidTime(voided,prior,last?epoch(last.startedAt):null,now,end)||voided.sequence!==r.currentRound||voided.roundId!==null&&(last?.id!==voided.roundId||count(voided.roundId)===2||epoch(last.completedAt)!==voided.at)||voided.roundId===null&&(rounds.length===3||last&&count(last.id)!==2)||voided.reason==="round-timeout"&&voided.roundId===null||voided.reason==="start-timeout"&&voided.roundId!==null)return null;}
 else if(r.status==="finished"){if(rounds.length!==3||active||results.length!==6||(t.finalizedAt!==null&&(!time(epoch(t.finalizedAt))||epoch(t.finalizedAt)<prior||epoch(t.finalizedAt)>=end||epoch(t.finalizedAt)>now)))return null;}
 else if(t.finalizedAt!==null||(r.currentRound===0?r.status!=="waiting":r.status!=="active")||rounds.length===3&&!active)return null;
 return {t,r,rounds,stored,count,last,active,end,now,sqlNow:Math.floor(now/1000)*1000,deadline:active?epoch(active.startedAt)+P.roundWindowMs:prior+P.openWindowMs};
}
/** Future adapter must lock ticket/room and load authoritative state; open and
 * expiry are internal worker commands only, actor from authenticated session.
 * The planner neither writes nor verifies physical evidence. */
export function decideRankedPlay(s:RankedPlaySnapshot,c:RankedPlayCommand):RankedPlayDecision{
 const v=valid(s);if(!v||c.ticketId!==v.t.id)return {type:"invalid"};
 const {t,r,rounds,stored,count,last,active,end,now,sqlNow,deadline}=v,closed=r.status==="finished";
 if(c.type==="submit"){
  if(!t.accountIds.includes(c.actorAccountId))return {type:"forbidden"};
  if(!validValues(c)||!id(c.roundId)||!id(c.sequence))return {type:"invalid"};
  const penalty=canonicalRankedPenalty(c.inspectionMs,c.penalty);
  if(penalty!=="DNF"&&isBelowHardFloor("333",c.elapsedMs))return {type:"invalid"};
  const round=rounds.find(x=>x.id===c.roundId&&x.sequence===c.sequence);if(!round)return {type:"stale"};
  const old=stored.get(key(c.roundId,c.actorAccountId));
  if(old)return old.elapsedMs===c.elapsedMs&&old.inspectionMs===c.inspectionMs&&old.penalty===penalty?{type:"existing-result",result:old}:{type:"conflict"};
  if(closed)return {type:"closed"};if(!active||active.id!==c.roundId||active.sequence!==c.sequence)return {type:"stale"};
  if(now>=deadline||now>=end)return {type:"timeout-required"};
  if(sqlNow<epoch(active.startedAt))return {type:"wait"};
  const previousElapsedMs=rounds.filter(x=>x.sequence<active.sequence).flatMap(x=>{const prior=stored.get(key(x.id,c.actorAccountId));return prior?[prior.elapsedMs]:[];});
  const flags=competitionIntegrityFlags({eventId:"333",elapsedMs:c.elapsedMs,inspectionMs:c.inspectionMs,roundStartedAt:active.startedAt,now:sqlNow,previousElapsedMs});
  if(c.elapsedMs+c.inspectionMs>sqlNow-epoch(active.startedAt)+RANKED_WALL_TIME_TOLERANCE_MS&&!flags.includes("impossible_time"))flags.unshift("impossible_time");
  const result:RankedResultSnapshot={roundId:active.id,accountId:c.actorAccountId,elapsedMs:c.elapsedMs,inspectionMs:c.inspectionMs,penalty,submittedAt:sqlNow,integrityFlags:serializeIntegrityFlags(flags)};
  const complete=count(active.id)===1;
  return {type:"record-result",result,closeRoundAt:complete?sqlNow:null,finishGameplay:complete&&active.sequence===3};
 }
 if(c.type==="open"){
  if(!Number.isSafeInteger(c.expectedCurrentRound)||c.expectedCurrentRound<0||c.expectedCurrentRound>=3||!validScramble(c.scramble))return {type:"invalid"};
  const sequence=c.expectedCurrentRound+1,old=rounds.find(x=>x.sequence===sequence);
  if(old)return {type:"existing-round",roundId:old.id,sequence};
  if(closed)return {type:"closed"};if(c.expectedCurrentRound!==r.currentRound)return {type:"stale"};if(active)return {type:"wait"};
  if(now>=deadline||now>=end)return {type:"timeout-required"};
  if(sqlNow<epoch(last?.completedAt??t.createdAt))return {type:"wait"};
  const scramble=normalize(c.scramble);if(rounds.some(x=>normalize(x.scramble)===scramble))return {type:"conflict"};
  return {type:"open-round",sequence,scramble,startedAt:sqlNow,deadline:Math.min(sqlNow+P.roundWindowMs,end)};
 }
 if(c.type!=="expire")return {type:"invalid"};
 if(closed)return {type:"closed"};
 if(c.expectedCurrentRound!==r.currentRound||c.expectedRoundId!==(active?.id??null))return {type:"stale"};
 if(now<deadline&&now<end||sqlNow<epoch(last?.completedAt??t.createdAt))return {type:"wait"};
 return {type:"void-unrated",record:{reason:now>=end?"season-ended":active?"round-timeout":"start-timeout",at:sqlNow,sequence:r.currentRound,roundId:active?.id??null},closeRoundAt:active?sqlNow:null,missingAccountIds:active?t.accountIds.filter(x=>!stored.has(key(active.id,x))):[]};
}
