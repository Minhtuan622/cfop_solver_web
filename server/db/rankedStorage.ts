import {randomUUID} from "node:crypto";
import {and,asc,eq,gt,gte,inArray,isNull,isNotNull,lte,ne,notExists,or} from "drizzle-orm";
import {cfopAccounts,cfopCompetitionMembers,cfopCompetitionRooms,cfopRankedOffers,cfopRankedQueue,cfopRankedTickets,cfopSocialBlocks} from "../../drizzle/schema";
import {requireDb} from "./core";
import {lockRankedGuard} from "./rankedGuard";
import {createCompetitionCode} from "../services/competition";
import {RANKED_RULES,type RankedMatchTicket} from "../services/rankedCompetition";
import {decideRankedReservation,planRankedPairs,RANKED_MATCHMAKING_POLICY as P,type MatchmakingSeason,type MatchmakingSnapshot,type RankedQueueRow,type ReservationAction,type ReservationRecord,type ServerRating} from "../services/rankedMatchmaking";
type Db=Awaited<ReturnType<typeof requireDb>>;
type Tx=Parameters<Parameters<Db["transaction"]>[0]>[0];
type Context={cfopAccount:{id:number}|null};
type QueueOutcome={type:"queued"|"reserved"|"cancelled";row:RankedQueueRow}|{type:"stale"|"unavailable"|"full"};
type OfferOutcome={type:"accepted"|"released"|"closed"|"wait"|"unavailable"}|{type:"ticket-intent";intentId:string};
type IntentExpiryOutcome={type:"expired"|"closed"|"wait"|"promoted"|"unavailable"};
const MAX_INTENT_SWEEP=50;
/** Review only. No production constructor, router, worker, or ledger. Authority
 * reads must be server-owned, transaction-bound, and never browser data. */
export function createRankedStorage(db:Db,authority:{season:MatchmakingSeason;ratings:(tx:Tx,ids:readonly number[],season:MatchmakingSeason)=>Promise<readonly ServerRating[]>},clock=Date.now,ids:{roomCode:()=>string;ticketId:()=>string}={roomCode:()=>createCompetitionCode(10),ticketId:randomUUID}){
 const season=Object.freeze({...authority.season});
 if(!/^[A-Za-z0-9_-]{1,80}$/.test(season.id)||!Number.isSafeInteger(season.startsAt)||!Number.isSafeInteger(season.endsAt)||season.startsAt<0||season.endsAt<=season.startsAt)throw Error("Invalid ranked season");
 const actor=(ctx:Context)=>{const n=ctx.cfopAccount?.id;return Number.isSafeInteger(n)&&n!>0?n!:null;};
 function now(previous=0){const n=clock();if(!Number.isSafeInteger(n)||n<previous)throw Error("Invalid ranked clock");return n;}
 // Every ranked writer takes singleton guard first. No network work under it.
 async function locked<T>(work:(tx:Tx,at:number)=>Promise<T>){return db.transaction(async tx=>{
  if(!await lockRankedGuard(tx))throw Error("Ranked migration missing");
  return work(tx,now());
 },{isolationLevel:"read committed"});}
 async function queue(tx:Tx,accountId:number){return (await tx.select().from(cfopRankedQueue).where(eq(cfopRankedQueue.accountId,accountId)).for("update"))[0];}
 async function offer(tx:Tx,id:string){return(await tx.select().from(cfopRankedOffers).where(eq(cfopRankedOffers.id,id)).for("update"))[0];}
 function empty(at:number):MatchmakingSnapshot{return {complete:false,now:at,season,queue:[],ratings:[],availability:[],blocks:[],activity:[]};}
 async function snapshot(tx:Tx,at:number,rows:RankedQueueRow[]):Promise<MatchmakingSnapshot>{
  const accountsIds=[...new Set(rows.map(r=>r.accountId))].sort((a,b)=>a-b);
  if(!accountsIds.length)return {...empty(now(at)),complete:true};
  const accounts=await tx.select({id:cfopAccounts.id,lockedAt:cfopAccounts.lockedAt}).from(cfopAccounts).where(inArray(cfopAccounts.id,accountsIds)).orderBy(asc(cfopAccounts.id)).for("update");
  const members=await tx.select({accountId:cfopCompetitionMembers.accountId,roomId:cfopCompetitionMembers.roomId}).from(cfopCompetitionMembers).innerJoin(cfopCompetitionRooms,eq(cfopCompetitionMembers.roomId,cfopCompetitionRooms.id)).where(and(inArray(cfopCompetitionMembers.accountId,accountsIds),eq(cfopCompetitionMembers.role,"player"),isNull(cfopCompetitionMembers.removedAt),ne(cfopCompetitionRooms.status,"finished"))).for("update");
  const blocks=await tx.select({blockerId:cfopSocialBlocks.blockerId,blockedId:cfopSocialBlocks.blockedId}).from(cfopSocialBlocks).where(and(inArray(cfopSocialBlocks.blockerId,accountsIds),inArray(cfopSocialBlocks.blockedId,accountsIds))).limit(P.maxConstraintRows+1).for("update");
  const offers=await tx.select().from(cfopRankedOffers).where(and(or(inArray(cfopRankedOffers.accountA,accountsIds),inArray(cfopRankedOffers.accountB,accountsIds)),or(inArray(cfopRankedOffers.state,["pending","ticketed"]),gte(cfopRankedOffers.createdAt,at-P.pairCooldownMs)))).limit(P.maxConstraintRows+1).for("update");
  const ratings=await authority.ratings(tx,accountsIds,season);
  return {complete:blocks.length<=P.maxConstraintRows&&offers.length<=P.maxConstraintRows,now:now(at),season,queue:rows,ratings,blocks,
   availability:accounts.map(a=>({accountId:a.id,eligible:!a.lockedAt,activePlayerRoomId:members.find(m=>m.accountId===a.id)?.roomId??null,activeRankedTicketId:offers.find(o=>o.state==="ticketed"&&(o.accountA===a.id||o.accountB===a.id))?.ticketIntentId??null,cooldownUntil:0})),
   activity:offers.map(o=>({reservationId:o.id,accountIds:[o.accountA,o.accountB],state:o.state==="pending"||o.state==="ticketed"?"held":"released",createdAt:o.createdAt,playedAt:null}))};
 }
 async function enqueue(ctx:Context,expected:number):Promise<QueueOutcome>{
  const accountId=actor(ctx);if(!accountId||!Number.isSafeInteger(expected)||expected<0)return {type:"unavailable"};
  return locked(async(tx,at)=>{
   if(at<season.startsAt||at+P.acceptWindowMs+P.seasonCloseBufferMs>season.endsAt)return {type:"unavailable"};
   const old=await queue(tx,accountId),after=now(at);
   if(old&&old.seasonId===season.id&&old.expiresAt>after&&old.state!=="cancelled"&&(expected===old.generation||expected===old.generation-1)){
    if(old.state==="queued"||old.reservationId&&await offer(tx,old.reservationId)){if(old.expiresAt>now(after))return {type:old.state,row:old};}
   }
   if((old?.generation??0)!==expected||expected>=2147483647)return {type:"stale"};
   if(old?.state==="reserved"&&old.reservationId&&await offer(tx,old.reservationId))return {type:"unavailable"};
   const row:RankedQueueRow={accountId,requestId:randomUUID(),generation:expected+1,seasonId:season.id,enqueuedAt:after,expiresAt:after+P.queueTtlMs,state:"queued",reservationId:null};
   const s=await snapshot(tx,after,[row]),a=s.availability[0],r=s.ratings[0];
   if(!s.complete||!a?.eligible||a.activePlayerRoomId!==null||a.activeRankedTicketId!==null||s.activity.some(x=>x.state==="held")||s.ratings.length!==1||r?.accountId!==accountId||r.seasonId!==season.id||!Number.isSafeInteger(r.rating)||!Number.isSafeInteger(r.revision)||r.revision<0)return {type:"unavailable"};
   const active=await tx.select({id:cfopRankedQueue.accountId}).from(cfopRankedQueue).where(and(eq(cfopRankedQueue.seasonId,season.id),ne(cfopRankedQueue.state,"cancelled"),gt(cfopRankedQueue.expiresAt,s.now))).limit(P.maxQueueBatch).for("update");
   if(active.length>=P.maxQueueBatch)return {type:"full"};
   const enqueuedAt=now(s.now);if(enqueuedAt+P.acceptWindowMs+P.seasonCloseBufferMs>season.endsAt)return {type:"unavailable"};
   const final={...row,enqueuedAt,expiresAt:enqueuedAt+P.queueTtlMs};
   if(old)await tx.update(cfopRankedQueue).set(final).where(eq(cfopRankedQueue.accountId,accountId));else await tx.insert(cfopRankedQueue).values(final);
   return {type:"queued",row:final};
  });
 }
 async function cancelQueue(ctx:Context,generation:number):Promise<QueueOutcome>{
  const n=actor(ctx);if(!n)return {type:"unavailable"};
  return locked(async tx=>{const r=await queue(tx,n);if(!r||r.generation!==generation)return {type:"stale"};if(r.state==="reserved")return {type:"reserved",row:r};await tx.update(cfopRankedQueue).set({state:"cancelled",reservationId:null}).where(eq(cfopRankedQueue.accountId,n));return {type:"cancelled",row:{...r,state:"cancelled",reservationId:null}};});
 }
 async function reserve(){return locked(async(tx,at)=>{
  const rows=await tx.select().from(cfopRankedQueue).where(and(eq(cfopRankedQueue.seasonId,season.id),eq(cfopRankedQueue.state,"queued"),gt(cfopRankedQueue.expiresAt,at))).orderBy(asc(cfopRankedQueue.enqueuedAt),asc(cfopRankedQueue.accountId)).limit(P.maxQueueBatch+1).for("update");
  if(rows.length>P.maxQueueBatch)return [];
  const plans=planRankedPairs(await snapshot(tx,at,rows));
  for(const p of plans){await tx.insert(cfopRankedOffers).values({id:p.id,accountA:p.seats[0].accountId,accountB:p.seats[1].accountId,createdAt:p.createdAt,acceptBy:p.acceptBy,state:"pending",proposal:p,acceptances:[]});await tx.update(cfopRankedQueue).set({state:"reserved",reservationId:p.id}).where(inArray(cfopRankedQueue.accountId,p.seats.map(x=>x.accountId)));}
  return plans.map(p=>p.id);
 });}
 function record(o:typeof cfopRankedOffers.$inferSelect):ReservationRecord {if(o.proposal.id!==o.id||o.proposal.seats[0]?.accountId!==o.accountA||o.proposal.seats[1]?.accountId!==o.accountB||o.proposal.createdAt!==o.createdAt||o.proposal.acceptBy!==o.acceptBy)throw Error("Corrupt ranked offer");return {proposal:o.proposal,state:o.state,acceptances:o.acceptances,ticketId:o.ticketIntentId};}
 async function seats(tx:Tx,o:typeof cfopRankedOffers.$inferSelect){return tx.select().from(cfopRankedQueue).where(inArray(cfopRankedQueue.accountId,[o.accountA,o.accountB])).orderBy(asc(cfopRankedQueue.accountId)).for("update");}
 // Recovery never continues a possibly deadlocked/aborted SQL transaction:
 // normal transaction must reject and unwind before a new guard acquisition.
 async function transitionOnce(id:string,action:ReservationAction,recovery=false):Promise<OfferOutcome>{
  if(!/^[0-9a-f]{64}$/.test(id))return {type:"unavailable"};
  return locked(async(tx,at)=>{
   const o=await offer(tx,id);if(!o||action.type!=="expire"&&![o.accountA,o.accountB].includes(action.actorAccountId))return {type:"unavailable"};
   const rows=await seats(tx,o),r=record(o);
   const s=o.state==="pending"&&!recovery?await snapshot(tx,at,rows):empty(now(at));
   // Internal expiry is not cancellation. An outage before deadline must
   // not release a pending offer, even if eligibility could not be loaded.
   if(recovery&&action.type==="expire"&&o.state==="pending"&&s.now<o.acceptBy)return {type:"wait"};
   const d=decideRankedReservation(r,s,action);
   switch(d.type){
    case "existing-ticket":return {type:"ticket-intent",intentId:d.ticketId};
    case "accepted":await tx.update(cfopRankedOffers).set({acceptances:d.acceptances}).where(eq(cfopRankedOffers.id,id));return {type:"accepted"};
    case "ticket-ready":{const intentId=randomUUID();await tx.update(cfopRankedOffers).set({state:"ticketed",ticketIntentId:intentId,acceptances:d.acceptances}).where(eq(cfopRankedOffers.id,id));return {type:"ticket-intent",intentId};}
    case "release":await tx.update(cfopRankedOffers).set({state:d.reason==="expired"?"expired":"cancelled"}).where(eq(cfopRankedOffers.id,id));
     for(const seat of d.seats){const row=rows.find(x=>x.accountId===seat.accountId);if(!row||row.generation!==seat.generation||row.requestId!==seat.requestId||row.state!=="reserved"||row.reservationId!==id)continue;
      const requeue=!d.requeueNeedsValidation&&row.generation<2147483647&&d.requeue.some(x=>x.accountId===seat.accountId);
      await tx.update(cfopRankedQueue).set(requeue?{state:"queued",reservationId:null,generation:row.generation+1,requestId:randomUUID()}:{state:"cancelled",reservationId:null}).where(eq(cfopRankedQueue.accountId,row.accountId));}return {type:"released"};
    case "closed":case "wait":return {type:d.type};default:return {type:"unavailable"};
   }
  });
 }
 /** Explicit cancellation and due expiry remain recoverable when rating/
  * constraint reads fail. A fresh locked incomplete snapshot can only release
  * exact pending generations; D2 marks suggested requeue unvalidated, so
  * both retained rows become cancelled, never silently queued. Ticketed
  * intent/room abort is a separate future lifecycle. No acceptance fallback.
  */
 async function transition(id:string,action:ReservationAction):Promise<OfferOutcome>{
  try{return await transitionOnce(id,action);}
  catch(initialError){
   if(action.type!=="cancel"&&action.type!=="expire")throw initialError;
   try{return await transitionOnce(id,action,true);}
   catch(recoveryError){throw new AggregateError([initialError,recoveryError],"Ranked release recovery failed");}
  }
 }
 function respond(ctx:Context,id:string,action:"accept"|"cancel"):Promise<OfferOutcome>{const n=actor(ctx);return n&&(action==="accept"||action==="cancel")?transition(id,{type:action,actorAccountId:n}):Promise.resolve({type:"unavailable"});}
 async function promote(ctx:Context,intentId:string):Promise<{type:"unavailable"}|{type:"promoted";ticket:RankedMatchTicket;roomCode:string}>{
  const n=actor(ctx);if(!n||!/^[-0-9a-f]{36}$/.test(intentId))return {type:"unavailable"};
  return locked(async(tx,at)=>{
   const [o]=await tx.select().from(cfopRankedOffers).where(eq(cfopRankedOffers.ticketIntentId,intentId)).for("update");
   if(!o||o.state!=="ticketed"||![o.accountA,o.accountB].includes(n)||o.proposal.seasonId!==season.id)return {type:"unavailable"};const r=record(o);
   async function present(t:typeof cfopRankedTickets.$inferSelect){
    if(t.offerId!==o.id||t.accountA!==o.accountA||t.accountB!==o.accountB||t.seasonId!==season.id||t.rules!==RANKED_RULES||t.origin!=="matchmaker")return {type:"unavailable"} as const;
    const [room]=await tx.select().from(cfopCompetitionRooms).where(eq(cfopCompetitionRooms.id,t.roomId)).for("update");if(!room)return {type:"unavailable"} as const;
    const ticket:RankedMatchTicket={id:t.id,origin:"matchmaker",rules:RANKED_RULES,seasonId:t.seasonId,roomId:t.roomId,accountIds:[o.accountA,o.accountB],createdAt:t.createdAt,finalizedAt:null};
    return {type:"promoted",ticket,roomCode:room.code} as const;
   }
   const [existing]=await tx.select().from(cfopRankedTickets).where(eq(cfopRankedTickets.intentId,intentId)).for("update");if(existing)return present(existing);
   if(at>=o.acceptBy||r.acceptances.length!==2)return {type:"unavailable"};
   const s=await snapshot(tx,at,await seats(tx,o));
   const d=decideRankedReservation({...r,state:"pending",ticketId:null},{...s,availability:s.availability.map(a=>({...a,activeRankedTicketId:a.activeRankedTicketId===intentId?null:a.activeRankedTicketId}))},{type:"accept",actorAccountId:n});
   if(d.type!=="ticket-ready")return {type:"unavailable"};
   const [result]=await tx.insert(cfopCompetitionRooms).values({code:ids.roomCode(),name:"Ranked 1v1",hostAccountId:o.accountA,maxPlayers:2,format:"best_of_3",eventId:"333",multiBlindCubes:2});
   const roomId=Number(result.insertId);if(!Number.isSafeInteger(roomId)||roomId<=0)throw Error("Ranked room insert failed");
   await tx.insert(cfopCompetitionMembers).values([{roomId,accountId:o.accountA,role:"player"},{roomId,accountId:o.accountB,role:"player"}]);
   const issuedAt=now(s.now);if(issuedAt>=o.acceptBy||issuedAt+P.seasonCloseBufferMs>season.endsAt)throw Error("Ranked promotion deadline passed");
   const ticket={id:ids.ticketId(),intentId,offerId:o.id,roomId,accountA:o.accountA,accountB:o.accountB,seasonId:season.id,rules:RANKED_RULES,origin:"matchmaker" as const,createdAt:issuedAt};
   await tx.insert(cfopRankedTickets).values(ticket);const promoted=await present(ticket);if(promoted.type!=="promoted")throw Error("Ranked readback failed");return promoted;
  });
 }
 /** Only the never-promoted consent handoff can expire here. The ticket
  * fence is immutable; promoted games need a separate durable void protocol.
  * This helper is called only while holding the rank guard and offer lock.
  */
 async function expireAcceptedLocked(tx:Tx,o:typeof cfopRankedOffers.$inferSelect,at:number):Promise<IntentExpiryOutcome>{
  const intent=o.ticketIntentId;
  if(!intent||!/^[-0-9a-f]{36}$/.test(intent))return {type:"unavailable"};
  // Check BOTH unique references: even inconsistent legacy data must never
  // turn a durable room into an unpromoted intent eligible for cleanup.
  const [ticket]=await tx.select({id:cfopRankedTickets.id}).from(cfopRankedTickets)
    .where(or(eq(cfopRankedTickets.intentId,intent),eq(cfopRankedTickets.offerId,o.id))).limit(1).for("update");
  if(ticket)return {type:"promoted"};
  if(o.state==="expired")return {type:"expired"};
  if(o.state!=="ticketed")return {type:"closed"};
  const decisionAt=now(at);
  if(decisionAt<o.acceptBy)return {type:"wait"};
  let r:ReservationRecord;
  try{r=record(o);}catch{return {type:"unavailable"};}
  if(r.acceptances.length!==2)return {type:"unavailable"};
  const rows=await seats(tx,o);
  // Reuse D2's structural/chronology checks; expiry does not require a
  // live rating provider. No blind requeue on the incomplete snapshot.
  const decision=decideRankedReservation({...r,state:"pending",ticketId:null},empty(now(decisionAt)),{type:"expire"});
  if(decision.type!=="release"||decision.reason!=="expired")return {type:"unavailable"};
  // Keep the unique intent ID for stable terminal replay. No room, ticket,
  // rounds, result, DNF, rating or adjudication row is created or removed.
  const [changed]=await tx.update(cfopRankedOffers).set({state:"expired"}).where(and(eq(cfopRankedOffers.id,o.id),eq(cfopRankedOffers.state,"ticketed"),eq(cfopRankedOffers.ticketIntentId,intent)));
  if(changed.affectedRows!==1)throw Error("Ranked intent expiry conflict");
  for(const seat of decision.seats){
   const current=rows.find(row=>row.accountId===seat.accountId);
   if(!current||current.generation!==seat.generation||current.requestId!==seat.requestId||current.state!=="reserved"||current.reservationId!==o.id)continue;
   const [released]=await tx.update(cfopRankedQueue).set({state:"cancelled",reservationId:null}).where(and(
    eq(cfopRankedQueue.accountId,seat.accountId),eq(cfopRankedQueue.generation,seat.generation),eq(cfopRankedQueue.requestId,seat.requestId),
    eq(cfopRankedQueue.state,"reserved"),eq(cfopRankedQueue.reservationId,o.id)));
   if(released.affectedRows!==1)throw Error("Ranked intent seat expiry conflict");
  }
  return {type:"expired"};
 }
 /** Internal, targeted idempotent expiry. No participant/public route. */
 async function expireAcceptedIntent(offerId:string,intentId:string):Promise<IntentExpiryOutcome>{
  if(!/^[0-9a-f]{64}$/.test(offerId)||!/^[-0-9a-f]{36}$/.test(intentId))return {type:"unavailable"};
  return locked(async(tx,at)=>{
   const o=await offer(tx,offerId);
   if(!o||o.ticketIntentId!==intentId)return {type:"unavailable"};
   return expireAcceptedLocked(tx,o,at);
  });
 }
 /** Bounded internal tick. SQL excludes promoted tickets BEFORE LIMIT so
  * old durable tickets cannot starve the unpromoted deadline queue.
  * No scheduler here; rank guard serializes sweep and promotion. */
 async function sweepExpiredAcceptedIntents(limit=MAX_INTENT_SWEEP){
  if(!Number.isSafeInteger(limit)||limit<1||limit>MAX_INTENT_SWEEP)throw RangeError("Invalid ranked intent expiry batch");
  return locked(async(tx,at)=>{
   const promoted=tx.select({id:cfopRankedTickets.id}).from(cfopRankedTickets).where(or(
    eq(cfopRankedTickets.intentId,cfopRankedOffers.ticketIntentId),eq(cfopRankedTickets.offerId,cfopRankedOffers.id)));
   const due=await tx.select().from(cfopRankedOffers).where(and(
    eq(cfopRankedOffers.state,"ticketed"),isNotNull(cfopRankedOffers.ticketIntentId),lte(cfopRankedOffers.acceptBy,at),notExists(promoted),
   )).orderBy(asc(cfopRankedOffers.acceptBy),asc(cfopRankedOffers.id)).limit(limit).for("update");
   let expired=0,unavailable=0;
   for(const o of due){
    const result=await expireAcceptedLocked(tx,o,now(at));
    if(result.type==="expired")expired++;
    else unavailable++;
   }
   return {examined:due.length,expired,unavailable};
  });
 }
 return {enqueue,cancelQueue,reserve,respond,expire:(id:string)=>transition(id,{type:"expire"}),promote,expireAcceptedIntent,sweepExpiredAcceptedIntents};
}
