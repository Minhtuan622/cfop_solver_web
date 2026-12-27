import { createHash } from "node:crypto";

/** Internal deterministic planner, never a browser rating or a live offer. */
export const RANKED_MATCHMAKING_POLICY = {
  rules: "333-head-to-head-elo-v1", version: "333-matchmaking-v1",
  queueTtlMs: 300_000, acceptWindowMs: 15_000, seasonCloseBufferMs: 300_000,
  pairCooldownMs: 60_000, pairDailyLimit: 3, maxQueueBatch: 200, maxConstraintRows: 40_000,
} as const;
const P = RANKED_MATCHMAKING_POLICY;
export type MatchmakingSeason = { id: string; startsAt: number; endsAt: number };
export type RankedQueueRow = { accountId: number; requestId: string; generation: number; seasonId: string; enqueuedAt: number; expiresAt: number; state: "queued" | "reserved" | "cancelled"; reservationId: string | null };
export type ServerRating = { accountId: number; seasonId: string; rating: number; revision: number };
export type AccountAvailability = { accountId: number; eligible: boolean; activePlayerRoomId: number | null; activeRankedTicketId: string | null; cooldownUntil: number };
export type PairActivity = { reservationId: string; accountIds: readonly [number,number]; state: "held" | "pending-review" | "played" | "released"; createdAt: number; playedAt: number | null };
export type MatchmakingSnapshot = { complete: boolean; now: number; season: MatchmakingSeason; queue: readonly RankedQueueRow[]; ratings: readonly ServerRating[]; availability: readonly AccountAvailability[]; blocks: readonly { blockerId: number; blockedId: number }[]; activity: readonly PairActivity[] };
export type QueueSeat = Pick<RankedQueueRow,"accountId"|"requestId"|"generation"|"enqueuedAt"|"expiresAt">;
type Seat = QueueSeat & { ratingRevision: number };
export type MatchProposal = { id: string; seasonId: string; rules: typeof P.rules; createdAt: number; acceptBy: number; seats: readonly [Seat,Seat] };
export type ReservationRecord = { proposal: MatchProposal; state: "pending"|"ticketed"|"cancelled"|"expired"; acceptances: readonly {accountId:number;acceptedAt:number}[]; ticketId: string|null };
export type ReservationAction = {type:"accept"|"cancel";actorAccountId:number} | {type:"expire"};
const id = (n:number) => Number.isSafeInteger(n)&&n>0;
const time = (n:number) => Number.isSafeInteger(n)&&n>=0&&n<=8_640_000_000_000_000;
const token = (s:string) => typeof s==="string"&&/^[A-Za-z0-9_-]{1,80}$/.test(s);
const pairKey = (a:number,b:number)=>a<b? a+":"+b:b+":"+a;
const day=(n:number)=>Math.floor(n/86_400_000);
export function matchmakingBand(waitMs:number) {
  if (!time(waitMs)) throw new RangeError("Invalid wait");
  return Math.min(400,100+50*Math.floor(waitMs/30_000));
}
function key(seasonId:string,seats:readonly QueueSeat[]) {
  return createHash("sha256").update(JSON.stringify([P.version,P.rules,seasonId,[...seats].sort((a,b)=>a.accountId-b.accountId).map(x=>[x.accountId,x.requestId,x.generation])])).digest("hex");
}
function unique<T extends {accountId:number}>(rows:readonly T[],n:number):T|undefined {
  const found=rows.filter(x=>x.accountId===n); return found.length===1?found[0]:undefined;
}
function validSnapshot(s:MatchmakingSnapshot) {
  const {season,now}=s;
  return s.complete===true&&time(now)&&token(season.id)&&time(season.startsAt)&&time(season.endsAt)&&season.startsAt<season.endsAt&&
  s.queue.length<=P.maxQueueBatch&&s.ratings.length<=P.maxQueueBatch&&s.availability.length<=P.maxQueueBatch&&s.activity.length<=P.maxConstraintRows&&s.blocks.length<=P.maxConstraintRows&&
  s.blocks.every(x=>id(x.blockerId)&&id(x.blockedId))&&new Set(s.activity.map(x=>x.reservationId)).size===s.activity.length&&s.activity.every(x=>token(x.reservationId)&&x.accountIds.length===2&&x.accountIds.every(id)&&x.accountIds[0]!==x.accountIds[1]&&time(x.createdAt)&&x.createdAt<=now&&["held","pending-review","played","released"].includes(x.state)&&
    (x.playedAt===null?x.state!=="played"&&x.state!=="pending-review":x.state!=="held"&&time(x.playedAt)&&x.playedAt>=x.createdAt&&x.playedAt<=now));
}
function candidate(s:MatchmakingSnapshot,n:number,hold:string|null) {
  const row=unique(s.queue,n),r=unique(s.ratings,n),a=unique(s.availability,n);
  if (!id(n)||!row||!r||!a||!token(row.requestId)||s.queue.filter(x=>x.requestId===row.requestId).length!==1||
    !id(row.generation)||row.seasonId!==s.season.id||!time(row.enqueuedAt)||!time(row.expiresAt)||row.enqueuedAt<s.season.startsAt||row.enqueuedAt>s.now||row.expiresAt<=s.now||row.expiresAt-row.enqueuedAt>P.queueTtlMs||
    row.state!==(hold===null?"queued":"reserved")||row.reservationId!==hold||r.seasonId!==s.season.id||!Number.isSafeInteger(r.rating)||!time(r.revision)||a.eligible!==true||a.activePlayerRoomId!==null||a.activeRankedTicketId!==null||!time(a.cooldownUntil)||a.cooldownUntil>s.now||
    s.activity.some(x=>x.state==="held"&&x.reservationId!==hold&&x.accountIds.includes(n))) return null;
  const seat:Seat={accountId:n,requestId:row.requestId,generation:row.generation,enqueuedAt:row.enqueuedAt,expiresAt:row.expiresAt,ratingRevision:r.revision};
  return {seat,rating:r.rating};
}
type Candidate=NonNullable<ReturnType<typeof candidate>>;
function allowed(s:MatchmakingSnapshot,a:Candidate,b:Candidate,hold:string|null) {
  const k=pairKey(a.seat.accountId,b.seat.accountId);
  if(a.seat.accountId===b.seat.accountId||s.blocks.some(x=>pairKey(x.blockerId,x.blockedId)===k)||Math.abs(a.rating-b.rating)>Math.min(matchmakingBand(s.now-a.seat.enqueuedAt),matchmakingBand(s.now-b.seat.enqueuedAt)))return false;
  const activity=s.activity.filter(x=>x.reservationId!==hold&&pairKey(...x.accountIds)===k);
  return !activity.some(x=>s.now-(x.playedAt??x.createdAt)<P.pairCooldownMs)&&activity.filter(x=>x.state==="held"||((x.state==="played"||x.state==="pending-review")&&day(x.playedAt!)===day(s.now))).length<P.pairDailyLimit;
}
export function planRankedPairs(s:MatchmakingSnapshot):MatchProposal[] {
  if(!validSnapshot(s)||s.now<s.season.startsAt||s.now+P.acceptWindowMs+P.seasonCloseBufferMs>s.season.endsAt)return [];
  const pool=s.queue.flatMap(row=>{const x=candidate(s,row.accountId,null);return x&&x.seat.expiresAt>=s.now+P.acceptWindowMs?[x]:[];}).sort((a,b)=>a.seat.enqueuedAt-b.seat.enqueuedAt||a.seat.accountId-b.seat.accountId);
  const used=new Set<number>(),out:MatchProposal[]=[];
  for(const [i,a] of pool.entries()){
    if(used.has(a.seat.accountId))continue;
    const b=pool.slice(i+1).find(x=>!used.has(x.seat.accountId)&&allowed(s,a,x,null)&&!s.activity.some(y=>y.reservationId===key(s.season.id,[a.seat,x.seat])));
    if(!b)continue;
    const seats=[a.seat,b.seat].sort((l,r)=>l.accountId-r.accountId) as [Seat,Seat];
    out.push({id:key(s.season.id,seats),seasonId:s.season.id,rules:P.rules,createdAt:s.now,acceptBy:s.now+P.acceptWindowMs,seats});
    seats.forEach(x=>used.add(x.accountId));
  }
  return out;
}
export type ReservationDecision = {type:"invalid"|"forbidden"|"closed"|"wait"|"unavailable"}|{type:"existing-ticket";ticketId:string}|{type:"accepted";acceptances:ReservationRecord["acceptances"]}|{type:"ticket-ready";idempotencyKey:string;acceptances:ReservationRecord["acceptances"];accountIds:readonly[number,number]}|{type:"release";reason:"cancelled"|"expired"|"changed";seats:readonly[QueueSeat,QueueSeat];requeue:readonly QueueSeat[];requeueNeedsValidation?:true};
export function decideRankedReservation(r:ReservationRecord,s:MatchmakingSnapshot,action:ReservationAction):ReservationDecision {
  // TypeScript is not an authorization boundary. Unknown runtime commands
  // must not fall through to the acceptance path.
  if (!action || !["accept","cancel","expire"].includes(action.type)) return {type:"invalid"};
  const p=r.proposal,[a,b]=p.seats;
  if(p.seats.length!==2||!a||!b||!id(a.accountId)||!id(b.accountId)||a.accountId>=b.accountId||a.requestId===b.requestId||!token(p.seasonId)||p.rules!==P.rules||!time(p.createdAt)||!time(s.now)||s.now<p.createdAt||p.acceptBy!==p.createdAt+P.acceptWindowMs||
    !p.seats.every(x=>token(x.requestId)&&id(x.generation)&&time(x.enqueuedAt)&&time(x.expiresAt)&&x.enqueuedAt<=p.createdAt&&x.expiresAt>=p.acceptBy&&x.expiresAt-x.enqueuedAt<=P.queueTtlMs&&time(x.ratingRevision))||p.id!==key(p.seasonId,p.seats))return {type:"invalid"};
  const accountIds=[a.accountId,b.accountId] as const;
  if(action.type!=="expire"&&!accountIds.includes(action.actorAccountId))return {type:"forbidden"};
  if(r.state==="ticketed")return r.ticketId&&token(r.ticketId)?{type:"existing-ticket",ticketId:r.ticketId}:{type:"invalid"};
  if(r.state!=="pending")return {type:"closed"};
  if(r.ticketId!==null||r.acceptances.length>2||new Set(r.acceptances.map(x=>x.accountId)).size!==r.acceptances.length||r.acceptances.some(x=>!accountIds.includes(x.accountId)||!time(x.acceptedAt)||x.acceptedAt<p.createdAt||x.acceptedAt>=p.acceptBy||x.acceptedAt>s.now))return {type:"invalid"};
  const accepts=[...r.acceptances].sort((l,h)=>l.accountId-h.accountId);
  const expired=s.now>=p.acceptBy;
  const complete=validSnapshot(s)&&s.season.id===p.seasonId;
  const entries=p.seats.map(x=>complete?candidate(s,x.accountId,p.id):null);
  const exact=(x:Seat,i:number)=>{const e=entries[i];return !!e&&e.seat.requestId===x.requestId&&e.seat.generation===x.generation&&e.seat.enqueuedAt===x.enqueuedAt&&e.seat.expiresAt===x.expiresAt;};
  const release=(reason:"cancelled"|"expired"|"changed",keep:(x:Seat)=>boolean):ReservationDecision=>({type:"release",reason,seats:p.seats,requeue:p.seats.filter((x,i)=>x.expiresAt>s.now&&keep(x)&&(!complete||exact(x,i))),...(!complete?{requeueNeedsValidation:true as const}:{})});
  if(expired||(complete&&s.now>=s.season.endsAt))return release("expired",x=>accepts.some(y=>y.accountId===x.accountId));
  if(action.type==="cancel")return release("cancelled",x=>x.accountId!==action.actorAccountId);
  if(!complete)return {type:"unavailable"};
  const [left,right]=entries;
  const own=s.activity.find(x=>x.reservationId===p.id);
  if(!left||!right||!p.seats.every(exact)||left.seat.ratingRevision!==a.ratingRevision||right.seat.ratingRevision!==b.ratingRevision||!own||own.state!=="held"||own.createdAt!==p.createdAt||pairKey(...own.accountIds)!==pairKey(...accountIds)||s.now+P.seasonCloseBufferMs>s.season.endsAt||!allowed(s,left,right,p.id))return release("changed",()=>true);
  if(action.type==="expire")return {type:"wait"};
  if(!accepts.some(x=>x.accountId===action.actorAccountId))accepts.push({accountId:action.actorAccountId,acceptedAt:s.now});
  accepts.sort((l,h)=>l.accountId-h.accountId);
  return accepts.length===2?{type:"ticket-ready",idempotencyKey:p.id,acceptances:accepts,accountIds}:{type:"accepted",acceptances:accepts};
}
