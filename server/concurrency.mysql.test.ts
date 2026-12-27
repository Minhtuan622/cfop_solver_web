import path from "node:path";
import { mkdtemp, mkdir, copyFile, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { and, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";
import { beforeAll, describe, expect, it } from "vitest";
import { cfopAccounts, cfopGroups, cfopCompetitionRounds, cfopCompetitionRooms, cfopCompetitionMembers, cfopRankedQueue, cfopRankedOffers, cfopRankedTickets, cfopRankedGuard, cfopSocialBlocks, cfopSocialFollows } from "../drizzle/schema";
import type { CompAttempt, CompAttempts } from "../shared/groupComp";
import * as db from "./db";
import { createRankedStorage } from "./db/rankedStorage";

// Cần MySQL thật vì mock không tái hiện được hai giao dịch chạy chen nhau.
// Chạy: TEST_DATABASE_URL=mysql://root:pw@127.0.0.1:3306/cfop_test pnpm vitest run server/concurrency.mysql.test.ts
const url = process.env.TEST_DATABASE_URL;
if (process.env.GITHUB_ACTIONS === "true" && !url) throw Error("CI requires TEST_DATABASE_URL");
if (url) {
  let parsed: URL;
  try { parsed = new URL(url); } catch { throw Error("TEST_DATABASE_URL must target loopback cfop_test"); }
  if (parsed.protocol !== "mysql:" || !["127.0.0.1","localhost","[::1]"].includes(parsed.hostname) || parsed.pathname !== "/cfop_test" || parsed.search || parsed.hash)
    throw Error("TEST_DATABASE_URL must target loopback cfop_test");
}
const ROUNDS = 10;
const time = (ms: number): CompAttempt => ({ ms, penalty: "none" });
const empty: CompAttempts = [null, null, null];

describe.skipIf(!url)("ghi đồng thời trên MySQL", () => {
  const run = Date.now().toString(36);
  let accounts: number[] = [];
  let compId = 0;

  beforeAll(async () => {
    const connection = await mysql.createConnection({ uri: url!, multipleStatements: true, allowPublicKeyRetrieval: true });
    const full=path.resolve(import.meta.dirname,"../drizzle");
    const prefix=await mkdtemp(path.join(tmpdir(),"cfop-legacy-migrations-"));
    try {
      // Fresh isolated CI DB only: an existing ranked table means this would
      // not actually exercise an upgrade with populated legacy rows.
      const [existing]=await connection.query("select TABLE_NAME from information_schema.TABLES where TABLE_SCHEMA=DATABASE() and TABLE_NAME like 'cfop_ranked_%'");
      if(Array.isArray(existing)&&existing.length)throw Error("Use a fresh disposable cfop_test DB for migration upgrade test");
      const journal=JSON.parse(await readFile(path.join(full,"meta/_journal.json"),"utf8"));
      const entries=journal.entries.filter((entry:{idx:number})=>entry.idx<=68);
      await mkdir(path.join(prefix,"meta"));
      await writeFile(path.join(prefix,"meta/_journal.json"),JSON.stringify({...journal,entries}));
      for(const entry of entries)await copyFile(path.join(full,entry.tag+".sql"),path.join(prefix,entry.tag+".sql"));
      await migrate(drizzle(connection),{migrationsFolder:prefix});
      process.env.DATABASE_URL=url;
      const handle=await db.requireDb();
      for(let index=0;index<4;index++){
        const [result]=await handle.insert(cfopAccounts).values({email:`c${run}${index}@example.test`,displayName:`Người ${index}`,passwordHash:"x"});
        accounts.push(Number(result.insertId));
      }
      const [group]=await handle.insert(cfopGroups).values({name:`g${run}`,ownerId:accounts[0]!});
      compId=await db.insertGroupComp({groupId:Number(group.insertId),name:"Giải",heldOn:"2026-12-26",events:[{eventId:"333",format:"mo3"}]});
      await db.addCompCompetitors(compId,["Legacy"],1000);
      const legacy=(await db.listCompCompetitors(compId)).find(x=>x.name==="Legacy")!.id;
      await db.saveCompResult({compId,competitorId:legacy,eventId:"333",format:"mo3",attempts:[time(10000),null,null],base:empty});
      const code=("L"+run).slice(0,10).toUpperCase();
      const [room]=await handle.insert(cfopCompetitionRooms).values({code,name:"Legacy room",hostAccountId:accounts[0]!,maxPlayers:2,format:"ao5",eventId:"333",multiBlindCubes:2});
      await handle.insert(cfopCompetitionMembers).values({roomId:Number(room.insertId),accountId:accounts[0]!,role:"player"});
      await migrate(drizzle(connection),{migrationsFolder:full});
      expect(await db.findCompetitionRoomByCode(code)).toMatchObject({id:Number(room.insertId),name:"Legacy room"});
      expect((await db.listCompResults(compId)).find(row=>row.competitorId===legacy)?.attempts).toEqual([time(10000),null,null]);
    } finally { await connection.end(); await rm(prefix,{recursive:true,force:true}); }
  }, 120_000);

  async function competitor(name: string) {
    await db.addCompCompetitors(compId, [name], 1000);
    return (await db.listCompCompetitors(compId)).find(row => row.name === name)!.id;
  }
  const stored = async (competitorId: number) =>
    (await db.listCompResults(compId)).find(row => row.competitorId === competitorId)?.attempts;
  const save = (competitorId: number, attempts: CompAttempts, base: CompAttempts = empty) =>
    db.saveCompResult({ compId, competitorId, eventId: "333", format: "mo3", attempts, base });

  it("hai trọng tài nhập hai ô khác nhau cùng lúc thì giữ cả hai", async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const id = await competitor(`a${round}`);
      await expect(Promise.all([save(id, [time(10_000), null, null]), save(id, [null, time(11_000), null])])).resolves.toEqual([true, true]);
      expect(await stored(id)).toEqual([time(10_000), time(11_000), null]);
    }
  });

  it("cùng sửa một ô thì một bên nhận xung đột, không đè âm thầm", async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const id = await competitor(`b${round}`);
      const outcomes = await Promise.all([save(id, [time(10_000), null, null]), save(id, [time(11_000), null, null])]);
      expect([...outcomes].sort()).toEqual([false, true]);
      expect((await stored(id))?.[0]).toEqual(time(outcomes[0] ? 10_000 : 11_000));
    }
  });

  it("xoá giờ của chính mình vẫn được", async () => {
    const id = await competitor("xoa");
    await save(id, [time(10_000), null, null]);
    await expect(save(id, empty, [time(10_000), null, null])).resolves.toBe(true);
    expect(await stored(id)).toBeUndefined();
  });

  it("đổi Ao5 sang Mo3 rồi sửa và đổi lại Ao5 vẫn giữ lượt 4–5", async () => {
    const values = { name: "Giải", heldOn: "2026-12-26" };
    const id = await competitor("format-change");
    const five = [time(10_000), time(11_000), time(12_000), time(13_000), time(14_000)];
    const setFormat = (format: "mo3" | "ao5") => db.updateGroupComp(compId, { ...values, events: [{ eventId: "333", format }] });
    try {
      await setFormat("ao5");
      await expect(db.saveCompResult({ compId, competitorId: id, eventId: "333", format: "ao5", attempts: five, base: Array(5).fill(null) })).resolves.toBe(true);
      await setFormat("mo3");
      await expect(db.saveCompResult({ compId, competitorId: id, eventId: "333", format: "ao5", attempts: five, base: five })).resolves.toBe("stale");
      await expect(save(id, empty, five.slice(0, 3))).resolves.toBe(true);
      await setFormat("ao5");
      expect(await stored(id)).toEqual([null, null, null, ...five.slice(3)]);
    } finally { await setFormat("mo3"); }
  });

  it("hai lần thêm người cùng lúc không vượt giới hạn", async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const limit = (await db.listCompCompetitors(compId)).length + 1;
      const outcomes = await Promise.all([db.addCompCompetitors(compId, [`l${round}x`], limit), db.addCompCompetitors(compId, [`l${round}y`], limit)]);
      expect(outcomes.filter(value => value === 1)).toHaveLength(1);
      expect((await db.listCompCompetitors(compId)).length).toBe(limit);
    }
  });

  async function room(code: string) {
    return db.createCompetitionRoom({ code, name: "Phòng", hostAccountId: accounts[0]!, maxPlayers: 2, format: "ao5", eventId: "333", multiBlindCubes: 2 });
  }

  it("mở lượt đồng thời: chỉ một lượt mới, không đóng nhầm lượt thắng", async () => {
    const { id, code } = await room(`R${run}`.slice(0, 10).toUpperCase());
    const initial = await db.startCompetitionRound(id, 1, "R U");
    expect(initial).not.toBeNull();
    const outcomes = await Promise.all([
      db.startCompetitionRound(id, 2, "U R"),
      db.startCompetitionRound(id, 2, "F U"),
    ]);
    expect(outcomes.filter(Boolean)).toHaveLength(1);
    expect(await db.getCompetitionActiveRound(id)).toMatchObject({ id: outcomes.find(Boolean)?.id, sequence: 2, status: "active" });
    expect(await db.getCompetitionRound(id, 1)).toMatchObject({ status: "finished" });
    expect(await db.findCompetitionRoomByCode(code)).toMatchObject({ currentRound: 2, status: "active" });
  });

  it("lỗi insert lượt mới rollback việc đóng lượt đang mở", async () => {
    const { id, code } = await room(`F${run}`.slice(0, 10).toUpperCase());
    const initial = await db.startCompetitionRound(id, 1, "R U");
    const handle = await db.requireDb();
    // Tạo lỗi UNIQUE có chủ đích chỉ trong phòng fixture này.
    await handle.insert(cfopCompetitionRounds).values({ roomId: id, sequence: 2, scramble: "X", status: "finished" });
    await expect(db.startCompetitionRound(id, 2, "U R")).rejects.toThrow();
    expect(await db.getCompetitionActiveRound(id)).toMatchObject({ id: initial?.id, sequence: 1, status: "active" });
    expect(await db.findCompetitionRoomByCode(code)).toMatchObject({ currentRound: 1, status: "active" });
  });

  it("hai người cùng giành chỗ cuối thì chỉ một người vào", async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const { id } = await room(`P${round}${run}`.slice(0, 10).toUpperCase());
      const outcomes = await Promise.all([1, 2, 3].map(index => db.joinCompetitionRoom(id, accounts[index]!, "player", 50)));
      expect([...outcomes].sort()).toEqual(["full", "full", "joined"]);
      expect((await db.listCompetitionMembers(id)).filter(member => member.role === "player")).toHaveLength(2);
    }
  });

  it("khán giả không chiếm chỗ người thi và có giới hạn riêng", async () => {
    const { id } = await room(`S${run}`.slice(0, 10).toUpperCase());
    await expect(db.joinCompetitionRoom(id, accounts[1]!, "spectator", 1)).resolves.toBe("joined");
    await expect(db.joinCompetitionRoom(id, accounts[2]!, "spectator", 1)).resolves.toBe("full");
    await expect(db.joinCompetitionRoom(id, accounts[2]!, "player", 1)).resolves.toBe("joined");
    await expect(db.joinCompetitionRoom(id, accounts[2]!, "player", 1)).resolves.toBe("member");
    const handle = await db.requireDb();
    const { cfopCompetitionRooms } = await import("../drizzle/schema");
    await handle.update(cfopCompetitionRooms).set({ status: "active" }).where(eq(cfopCompetitionRooms.id, id));
    await expect(db.joinCompetitionRoom(id, accounts[3]!, "player", 1)).resolves.toBe("started");
  });
  async function rankedFixture(label: string, startAt = Date.now()) {
    const handle=await db.requireDb(), players:number[]=[];
    for(let i=0;i<3;i++){const [r]=await handle.insert(cfopAccounts).values({email:`rank-${run}-${label}-${i}@example.test`,displayName:"Fixture",passwordHash:"x"});players.push(Number(r.insertId));}
    let now=startAt,revision=0;
    const season={id:`rank-${run}-${label}`,startsAt:now-1000,endsAt:now+3600000};
    const authority={season,ratings:async(_tx:unknown,ids:readonly number[])=>ids.map(accountId=>({accountId,seasonId:season.id,rating:1500,revision}))};
    const clock=()=>now, first=createRankedStorage(handle,authority,clock),second=createRankedStorage(handle,authority,clock);
    const ctx=(i:number)=>({cfopAccount:{id:players[i]}});
    const join=(i:number)=>first.enqueue(ctx(i),0);
    const stored=async(id:string)=>(await handle.select().from(cfopRankedOffers).where(eq(cfopRankedOffers.id,id)))[0];
    const rows=()=>handle.select().from(cfopRankedQueue).where(inArray(cfopRankedQueue.accountId,players));
    return {handle,players,first,second,ctx,join,stored,rows,authority,clock,advance:(ms:number)=>{now+=ms;},revise:()=>{revision++;}};
  }
  async function consent(f:Awaited<ReturnType<typeof rankedFixture>>){
    await Promise.all([f.join(0),f.join(1)]);
    const [id]=await f.first.reserve();
    await f.first.respond(f.ctx(0),id,"accept");
    const d=await f.second.respond(f.ctx(1),id,"accept");
    if(d.type!=="ticket-intent")throw Error("Missing consent");
    return {id,intentId:d.intentId};
  }
  it("ranked: concurrent joins and reservations are unique",async()=>{
    const f=await rankedFixture("reserve");
    const [a,b]=await Promise.all([f.join(0),f.second.enqueue(f.ctx(0),0)]);
    expect(a).toEqual(b);
    await Promise.all([f.join(1),f.join(2)]);
    expect((await Promise.all([f.first.reserve(),f.second.reserve()])).flat()).toHaveLength(1);
    expect((await f.rows()).filter(r=>r.state==="reserved")).toHaveLength(2);
  });
  it("ranked: concurrent consent is one intent; outsiders denied; promotion one fenced room",async()=>{
    const f=await rankedFixture("promote");
    await Promise.all([f.join(0),f.join(1)]);const [id]=await f.first.reserve();
    await expect(f.first.respond(f.ctx(2),id,"accept")).resolves.toEqual({type:"unavailable"});
    const replies=await Promise.all([f.first.respond(f.ctx(0),id,"accept"),f.second.respond(f.ctx(1),id,"accept")]);
    const intent=replies.find(x=>x.type==="ticket-intent");if(intent?.type!=="ticket-intent")throw Error("missing intent");
    const [a,b]=await Promise.all([f.first.promote(f.ctx(0),intent.intentId),f.second.promote(f.ctx(1),intent.intentId)]);
    expect(a).toEqual(b);if(a.type!=="promoted")throw Error("missing promotion");
    expect(a.ticket.finalizedAt).toBeNull();const roomId=a.ticket.roomId;
    expect(await f.handle.select().from(cfopCompetitionMembers).where(eq(cfopCompetitionMembers.roomId,roomId))).toHaveLength(2);
    expect(await db.findCompetitionRoomByCode(a.roomCode)).toBeNull();
    await expect(db.startCompetitionRound(roomId,1,"R U")).resolves.toBeNull();
    await db.finishCompetitionRoom(roomId);await db.deleteCompetitionRoom(roomId);
    const [room]=await f.handle.select().from(cfopCompetitionRooms).where(eq(cfopCompetitionRooms.id,roomId));
    expect(room.status).toBe("waiting");
    f.advance(16000);await expect(f.first.promote(f.ctx(0),intent.intentId)).resolves.toEqual(a);
  });
  it("ranked: cancel/expiry race, stale generation and no ticket",async()=>{
    const f=await rankedFixture("cancel");await Promise.all([f.join(0),f.join(1)]);const [id]=await f.first.reserve();
    await Promise.all([f.first.respond(f.ctx(0),id,"cancel"),f.second.respond(f.ctx(1),id,"accept")]);
    expect(await f.stored(id)).toMatchObject({state:"cancelled",ticketIntentId:null});
    await expect(f.first.cancelQueue(f.ctx(1),1)).resolves.toEqual({type:"stale"});
    const g=await rankedFixture("expire");await Promise.all([g.join(0),g.join(1)]);const [id2]=await g.first.reserve();await g.first.respond(g.ctx(0),id2,"accept");
    g.advance(15000);await Promise.all([g.first.expire(id2),g.second.respond(g.ctx(1),id2,"accept")]);
    expect(await g.stored(id2)).toMatchObject({state:"expired",ticketIntentId:null});
  });
  it("ranked: late authority read or changed block cannot promote",async()=>{
    const f=await rankedFixture("late");const {intentId}=await consent(f);
    const slow=createRankedStorage(f.handle,{...f.authority,ratings:async(tx,ids)=>{f.advance(15000);return f.authority.ratings(tx,ids);}},f.clock);
    await expect(slow.promote(f.ctx(0),intentId)).resolves.toEqual({type:"unavailable"});
    const g=await rankedFixture("block");const c=await consent(g);
    await g.handle.insert(cfopSocialBlocks).values({blockerId:g.players[1],blockedId:g.players[0]});
    await expect(g.first.promote(g.ctx(0),c.intentId)).resolves.toEqual({type:"unavailable"});
  });
  it("ranked: late promotion INSERT rolls room and members back",async()=>{
    const f=await rankedFixture("rollback");const {intentId}=await consent(f);
    const late=createRankedStorage(f.handle,f.authority,f.clock,{roomCode:()=>{f.advance(15000);return ("T"+run).slice(0,10).toUpperCase();},ticketId:()=>"00000000-0000-4000-8000-000000000000"});
    await expect(late.promote(f.ctx(0),intentId)).rejects.toThrow("Ranked promotion deadline passed");
    expect(await f.handle.select().from(cfopRankedTickets).where(eq(cfopRankedTickets.intentId,intentId))).toEqual([]);
    expect(await f.handle.select().from(cfopCompetitionRooms).where(eq(cfopCompetitionRooms.hostAccountId,f.players[0]))).toEqual([]);
    expect(await f.handle.select().from(cfopCompetitionMembers).where(inArray(cfopCompetitionMembers.accountId,f.players))).toEqual([]);
  });
  it("ranked: deletion clears identifying refs while room stays fenced",async()=>{
    const f=await rankedFixture("delete");const {intentId}=await consent(f);const a=await f.first.promote(f.ctx(0),intentId);if(a.type!=="promoted")throw Error("missing promotion");
    await f.handle.delete(cfopAccounts).where(eq(cfopAccounts.id,f.players[1]));
    const [marker]=await f.handle.select().from(cfopRankedTickets).where(eq(cfopRankedTickets.intentId,intentId));
    expect(marker).toMatchObject({offerId:null,accountB:null,roomId:a.ticket.roomId});
    expect(await db.findCompetitionRoomByCode(a.roomCode)).toBeNull();
  });

  it("ranked recovery: failed rating read after SQL permits authenticated cancel in fresh transaction, no blind requeue",async()=>{
    const f=await rankedFixture("provider-cancel");
    await Promise.all([f.join(0),f.join(1)]);
    const [id]=await f.first.reserve();
    let calls=0;
    const broken=createRankedStorage(f.handle,{...f.authority,ratings:async(tx,ids)=>{
      calls++;
      await tx.select({id:cfopAccounts.id}).from(cfopAccounts).where(inArray(cfopAccounts.id,[...ids]));
      throw Error("fixture rating unavailable");
    }},f.clock);
    await expect(broken.respond(f.ctx(2),id,"cancel")).resolves.toEqual({type:"unavailable"});
    expect(calls).toBe(0);
    await expect(broken.respond(f.ctx(0),id,"accept")).rejects.toThrow("fixture rating unavailable");
    expect(await f.stored(id)).toMatchObject({state:"pending",acceptances:[],ticketIntentId:null});
    await expect(broken.respond(f.ctx(0),id,"cancel")).resolves.toEqual({type:"released"});
    expect(calls).toBe(2);
    expect(await f.stored(id)).toMatchObject({state:"cancelled",ticketIntentId:null});
    expect((await f.rows()).filter(r=>r.state==="cancelled"&&r.reservationId===null)).toHaveLength(2);
    await expect(broken.respond(f.ctx(0),id,"cancel")).resolves.toEqual({type:"closed"});
    expect(calls).toBe(2);
  });
  it("ranked recovery: outage cannot expire early, due expiry releases exact seat without resurrecting stale generation",async()=>{
    const f=await rankedFixture("provider-expire");
    await Promise.all([f.join(0),f.join(1)]);
    const [id]=await f.first.reserve();
    await f.first.respond(f.ctx(0),id,"accept");
    const broken=createRankedStorage(f.handle,{...f.authority,ratings:async()=>{throw Error("fixture authority down");}},f.clock);
    await expect(broken.expire(id)).resolves.toEqual({type:"wait"});
    expect(await f.stored(id)).toMatchObject({state:"pending",ticketIntentId:null});
    // Simulate a replaced generation in this disposable fixture; recovery
    // must close only rows still bound to the exact old seat.
    await f.handle.update(cfopRankedQueue).set({generation:2,state:"queued",reservationId:null}).where(eq(cfopRankedQueue.accountId,f.players[1]));
    f.advance(15000);
    await expect(broken.expire(id)).resolves.toEqual({type:"released"});
    expect(await f.stored(id)).toMatchObject({state:"expired",ticketIntentId:null});
    const rows=await f.rows();
    expect(rows.find(r=>r.accountId===f.players[0])).toMatchObject({state:"cancelled",generation:1,reservationId:null});
    expect(rows.find(r=>r.accountId===f.players[1])).toMatchObject({state:"queued",generation:2,reservationId:null});
  });
  it("ranked recovery: ticketed replay never aborts consent or calls failed provider",async()=>{
    const f=await rankedFixture("provider-terminal");
    const {id,intentId}=await consent(f);
    const broken=createRankedStorage(f.handle,{...f.authority,ratings:async()=>{throw Error("must not call");}},f.clock);
    await expect(broken.respond(f.ctx(0),id,"cancel")).resolves.toEqual({type:"ticket-intent",intentId});
    expect(await f.stored(id)).toMatchObject({state:"ticketed",ticketIntentId:intentId});
  });

  // Explicit lock barriers: independent connections, not timing guesses.
  function deferred() {
    let resolve!: () => void;
    const promise=new Promise<void>(done=>{ resolve=done; });
    return {promise,resolve};
  }
  async function waitForGuardHeld(handle: Awaited<ReturnType<typeof db.requireDb>>) {
    for(let attempt=0;attempt<50;attempt++){
      try {
        await handle.transaction(async tx=>{
          await tx.select().from(cfopRankedGuard).where(eq(cfopRankedGuard.id,1)).for("update",{noWait:true});
        });
      } catch(e) {
        const err=e as {code?:string;cause?:{code?:string;errno?:number};errno?:number};
        if(err.code==="ER_LOCK_NOWAIT"||err.cause?.code==="ER_LOCK_NOWAIT"||err.errno===3572||err.cause?.errno===3572)return;
        throw e;
      }
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error("Expected writer to hold shared ranked guard before waiting on edge");
  }
  it("ranked block-first: privacy writer locks guard BEFORE blocked edge delete; promotion sees committed block",async()=>{
    const f=await rankedFixture("guard-block-first");
    const {intentId}=await consent(f);
    await f.handle.insert(cfopSocialFollows).values({followerId:f.players[0],followeeId:f.players[1]});
    const entered=deferred(),release=deferred();
    const held=f.handle.transaction(async tx=>{
      await tx.select().from(cfopSocialFollows).where(and(eq(cfopSocialFollows.followerId,f.players[0]),eq(cfopSocialFollows.followeeId,f.players[1]))).for("update");
      entered.resolve();await release.promise;
    });
    await entered.promise;
    const blocking=db.blockAccount(f.players[0],f.players[1]);
    try {
      await waitForGuardHeld(f.handle); // block row still absent; guard already held
      expect(await db.isBlockedEitherWay(f.players[0],f.players[1])).toBe(false);
      const promotion=f.first.promote(f.ctx(0),intentId);
      release.resolve();await held;await blocking;
      await expect(promotion).resolves.toEqual({type:"unavailable"});
      expect(await db.isBlockedEitherWay(f.players[0],f.players[1])).toBe(true);
      expect(await f.handle.select().from(cfopRankedTickets).where(eq(cfopRankedTickets.intentId,intentId))).toEqual([]);
    } finally {release.resolve();await Promise.allSettled([held,blocking]);}
    // Unblock must also serialize and still preserve original user behavior.
    const gEntered=deferred(),gRelease=deferred();
    const guard=f.handle.transaction(async tx=>{
      await tx.select().from(cfopRankedGuard).where(eq(cfopRankedGuard.id,1)).for("update");
      gEntered.resolve();await gRelease.promise;
    });
    await gEntered.promise;
    let unblocked=false;const unblocking=db.unblockAccount(f.players[0],f.players[1]).then(()=>{unblocked=true;});
    try {
      await new Promise(r=>setTimeout(r,75));
      expect(unblocked).toBe(false);
      expect(await db.isBlockedEitherWay(f.players[0],f.players[1])).toBe(true);
    } finally {gRelease.resolve();await Promise.allSettled([guard,unblocking]);}
    expect(unblocked).toBe(true);
    expect(await db.isBlockedEitherWay(f.players[0],f.players[1])).toBe(false);
  });
  it("ranked promotion-first: later privacy block succeeds without exposing or deleting unfinalized ticket",async()=>{
    const f=await rankedFixture("guard-promotion-first");
    const {intentId}=await consent(f);
    const entered=deferred(),release=deferred();
    const paused=createRankedStorage(f.handle,{...f.authority,ratings:async(tx,ids)=>{
      entered.resolve();await release.promise;return f.authority.ratings(tx,ids);
    }},f.clock);
    const promotion=paused.promote(f.ctx(0),intentId);
    await entered.promise;
    let blocked=false;const blocking=db.blockAccount(f.players[1],f.players[0]).then(()=>{blocked=true;});
    try {
      await new Promise(r=>setTimeout(r,75));
      expect(blocked).toBe(false);
      release.resolve();
      const result=await promotion;
      expect(result).toMatchObject({type:"promoted",ticket:{finalizedAt:null}});
      await blocking;
      expect(await db.isBlockedEitherWay(f.players[0],f.players[1])).toBe(true);
      if(result.type!=="promoted")throw Error("fixture promotion missing");
      expect(await db.findCompetitionRoomByCode(result.roomCode)).toBeNull();
      const [ticket]=await f.handle.select().from(cfopRankedTickets).where(eq(cfopRankedTickets.intentId,intentId));
      expect(ticket.roomId).toBe(result.ticket.roomId);
    } finally {release.resolve();await Promise.allSettled([promotion,blocking]);}
  });

  it("ranked intent expiry: exact deadline, concurrent retry, no ticket or blind requeue",async()=>{
    const f=await rankedFixture("intent-expire");
    const {id,intentId}=await consent(f);
    await expect(f.first.expireAcceptedIntent(id,"00000000-0000-4000-8000-000000000000")).resolves.toEqual({type:"unavailable"});
    f.advance(14999);
    await expect(f.first.expireAcceptedIntent(id,intentId)).resolves.toEqual({type:"wait"});
    expect(await f.stored(id)).toMatchObject({state:"ticketed",ticketIntentId:intentId});
    f.advance(1);
    const outcomes=await Promise.all([f.first.expireAcceptedIntent(id,intentId),f.second.expireAcceptedIntent(id,intentId),f.first.promote(f.ctx(0),intentId)]);
    expect(outcomes).toEqual([{type:"expired"},{type:"expired"},{type:"unavailable"}]);
    expect(await f.stored(id)).toMatchObject({state:"expired",ticketIntentId:intentId});
    expect(await f.handle.select().from(cfopRankedTickets).where(eq(cfopRankedTickets.intentId,intentId))).toEqual([]);
    expect(await f.handle.select().from(cfopCompetitionRooms).where(eq(cfopCompetitionRooms.hostAccountId,f.players[0]))).toEqual([]);
    const rows=await f.rows();
    expect(rows.filter(r=>r.state==="cancelled"&&r.reservationId===null&&r.generation===1)).toHaveLength(2);
    await expect(f.first.respond(f.ctx(0),id,"accept")).resolves.toEqual({type:"closed"});
    await expect(f.first.enqueue(f.ctx(0),1)).resolves.toMatchObject({type:"queued",row:{generation:2}});
  });
  it("ranked intent expiry: stale replacement generation survives exact release",async()=>{
    const f=await rankedFixture("intent-stale");
    const {id,intentId}=await consent(f);
    await f.handle.update(cfopRankedQueue).set({generation:2,requestId:"replacement-"+run,state:"queued",reservationId:null}).where(eq(cfopRankedQueue.accountId,f.players[1]));
    f.advance(15000);
    await expect(f.first.expireAcceptedIntent(id,intentId)).resolves.toEqual({type:"expired"});
    const rows=await f.rows();
    expect(rows.find(x=>x.accountId===f.players[0])).toMatchObject({generation:1,state:"cancelled",reservationId:null});
    expect(rows.find(x=>x.accountId===f.players[1])).toMatchObject({generation:2,requestId:"replacement-"+run,state:"queued",reservationId:null});
  });
  it("ranked intent expiry: promotion before deadline permanently protects ticket and room",async()=>{
    const f=await rankedFixture("intent-promoted");
    const {id,intentId}=await consent(f);
    f.advance(14999);
    const [promotion,expiry]=await Promise.all([f.first.promote(f.ctx(0),intentId),f.second.expireAcceptedIntent(id,intentId)]);
    if(promotion.type!=="promoted")throw Error("Expected pre-deadline promotion");
    expect(["wait","promoted"]).toContain(expiry.type);
    f.advance(1);
    await expect(f.first.expireAcceptedIntent(id,intentId)).resolves.toEqual({type:"promoted"});
    expect(await f.stored(id)).toMatchObject({state:"ticketed",ticketIntentId:intentId});
    const [ticket]=await f.handle.select().from(cfopRankedTickets).where(eq(cfopRankedTickets.intentId,intentId));
    expect(ticket).toMatchObject({id:promotion.ticket.id,roomId:promotion.ticket.roomId});
    const [room]=await f.handle.select().from(cfopCompetitionRooms).where(eq(cfopCompetitionRooms.id,promotion.ticket.roomId));
    expect(room.status).toBe("waiting");
    expect(await db.findCompetitionRoomByCode(promotion.roomCode)).toBeNull();
    expect((await f.rows()).filter(x=>x.state==="reserved")).toHaveLength(2);
  });
  it("ranked intent sweep: older promoted tickets excluded before bounded batch limit",async()=>{
    // Historical fixture clock isolates this batch from prior test seasons.
    const historical=Date.now()-3600000;
    const old=await rankedFixture("sweep-old",historical);
    const protectedIntent=await consent(old);
    const p=await old.first.promote(old.ctx(0),protectedIntent.intentId);
    if(p.type!=="promoted")throw Error("Expected protected old ticket");
    const a=await rankedFixture("sweep-a",historical+1000),b=await rankedFixture("sweep-b",historical+2000);
    const ai=await consent(a),bi=await consent(b);
    await expect(b.first.sweepExpiredAcceptedIntents(0)).rejects.toThrow("Invalid ranked intent expiry batch");
    await expect(b.first.sweepExpiredAcceptedIntents(51)).rejects.toThrow("Invalid ranked intent expiry batch");
    b.advance(15000);
    await expect(b.first.sweepExpiredAcceptedIntents(1)).resolves.toEqual({examined:1,expired:1,unavailable:0});
    expect(await a.stored(ai.id)).toMatchObject({state:"expired"});
    expect(await b.stored(bi.id)).toMatchObject({state:"ticketed"});
    await expect(b.second.sweepExpiredAcceptedIntents(1)).resolves.toEqual({examined:1,expired:1,unavailable:0});
    await expect(b.first.sweepExpiredAcceptedIntents(1)).resolves.toEqual({examined:0,expired:0,unavailable:0});
    expect(await b.stored(bi.id)).toMatchObject({state:"expired"});
    expect(await old.stored(protectedIntent.id)).toMatchObject({state:"ticketed"});
    expect(await old.handle.select().from(cfopRankedTickets).where(eq(cfopRankedTickets.intentId,protectedIntent.intentId))).toHaveLength(1);
  });

  const casualValues=(hostAccountId:number,code:string)=>({code,name:"Casual fixture",hostAccountId,maxPlayers:2,format:"ao5" as const,eventId:"333" as const,multiBlindCubes:2});
  it("casual guard: promotion-first denies new player create/join, permits spectator",async()=>{
    const f=await rankedFixture("casual-promotion-first");
    const {intentId}=await consent(f);
    const other=await db.createCompetitionRoom(casualValues(f.players[2],("Q"+run).slice(0,10).toUpperCase()));
    const entered=deferred(),release=deferred();
    const paused=createRankedStorage(f.handle,{...f.authority,ratings:async(tx,ids)=>{
      entered.resolve();await release.promise;return f.authority.ratings(tx,ids);
    }},f.clock);
    const promotion=paused.promote(f.ctx(0),intentId);
    await entered.promise;
    // Start two competing actual casual player writes during the held guard.
    const create=db.createCompetitionRoom(casualValues(f.players[0],("V"+run).slice(0,10).toUpperCase()));
    const join=db.joinCompetitionRoom(other.id,f.players[1],"player",50);
    // Attach handling before release to avoid unhandled concurrent rejection.
    const outcomes=Promise.allSettled([create,join]);
    try{
      release.resolve();
      const promoted=await promotion;
      if(promoted.type!=="promoted")throw Error("Expected promotion");
      const results=await outcomes;
      expect(results.map(x=>x.status)).toEqual(["rejected","rejected"]);
      for(const result of results)if(result.status==="rejected")expect(result.reason).toMatchObject({message:"Active ranked player room"});
      expect(await db.findCompetitionRoomByCode(("V"+run).slice(0,10).toUpperCase())).toBeNull();
      expect(await db.findCompetitionMember(other.id,f.players[1])).toBeNull();
      await expect(db.joinCompetitionRoom(other.id,f.players[1],"spectator",50)).resolves.toBe("joined");
      expect(await db.findCompetitionRoomByCode(promoted.roomCode)).toBeNull();
    }finally{release.resolve();await Promise.allSettled([promotion,outcomes]);}
  });
  it("casual guard: casual-create-first holds guard before waiting host FK, promotion sees membership",async()=>{
    const f=await rankedFixture("casual-create-first");
    const {intentId}=await consent(f);
    const entered=deferred(),release=deferred();
    const lock=f.handle.transaction(async tx=>{
      await tx.select({id:cfopAccounts.id}).from(cfopAccounts).where(eq(cfopAccounts.id,f.players[0])).for("update");
      entered.resolve();await release.promise;
    });
    await entered.promise;
    const create=db.createCompetitionRoom(casualValues(f.players[0],("X"+run).slice(0,10).toUpperCase()));
    try{
      await waitForGuardHeld(f.handle);
      const promotion=f.first.promote(f.ctx(0),intentId);
      release.resolve();await lock;
      const room=await create;
      expect(await db.findCompetitionMember(room.id,f.players[0])).toMatchObject({role:"player"});
      await expect(promotion).resolves.toEqual({type:"unavailable"});
      expect(await f.handle.select().from(cfopRankedTickets).where(eq(cfopRankedTickets.intentId,intentId))).toEqual([]);
    }finally{release.resolve();await Promise.allSettled([lock,create]);}
  });
  it("casual guard: rematch cannot copy a promoted ranked player; original roster intact",async()=>{
    const f=await rankedFixture("casual-rematch");
    const source=await db.createCompetitionRoom(casualValues(f.players[2],("Y"+run).slice(0,10).toUpperCase()));
    await db.joinCompetitionRoom(source.id,f.players[0],"player",50);
    await db.finishCompetitionRoom(source.id);
    const {intentId}=await consent(f);
    const promotion=await f.first.promote(f.ctx(0),intentId);
    if(promotion.type!=="promoted")throw Error("Expected promotion");
    const code=("Z"+run).slice(0,10).toUpperCase();
    await expect(db.createCompetitionRematch(source.id,code)).rejects.toThrow("Active ranked player room");
    expect(await db.findCompetitionRoomByCode(code)).toBeNull();
    expect(await db.findCompetitionMember(source.id,f.players[0])).toMatchObject({role:"player"});
  });
  it("casual guard: promoted player cannot switch casual spectator to player; spectator remains",async()=>{
    const f=await rankedFixture("casual-role");
    const room=await db.createCompetitionRoom(casualValues(f.players[2],("W"+run).slice(0,10).toUpperCase()));
    await db.joinCompetitionRoom(room.id,f.players[0],"spectator",50);
    const {intentId}=await consent(f);
    const promotion=await f.first.promote(f.ctx(0),intentId);
    if(promotion.type!=="promoted")throw Error("Expected promotion");
    await expect(db.updateCompetitionMemberRole(room.id,f.players[0],"player")).rejects.toThrow("Active ranked player room");
    expect(await db.findCompetitionMember(room.id,f.players[0])).toMatchObject({role:"spectator"});
  });

});
