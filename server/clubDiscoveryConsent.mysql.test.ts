// TEST-ONLY diagnostic. Intended solely for the existing isolated CI MySQL 8.4
// service, on the named disposable pilot branch. Do not merge into main.
import { randomBytes } from "node:crypto";
import mysql, { type Connection, type RowDataPacket } from "mysql2/promise";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { provinceName, PROVINCES } from "../shared/provinces";

const exactTestUrl = "mysql://root:ci@127.0.0.1:3306/cfop_test";
const enabled = process.env.CI === "true" && process.env.GITHUB_ACTIONS === "true" &&
  process.env.GITHUB_REPOSITORY?.toLowerCase() === "minhtuan622/cfop_solver_web" &&
  process.env.GITHUB_EVENT_NAME === "push" && process.env.GITHUB_REF === "refs/heads/diag/community-consent-db-pilot-261229" &&
  process.env.TEST_DATABASE_URL === exactTestUrl;
const token = randomBytes(6).toString("hex");
const applicationSchema = `cfop_club_app_${token}`;
const journalSchema = `cfop_club_journal_${token}`;
const app = applicationSchema;
const journal = journalSchema;
const owner = { id: 101, role: "owner" } as const;
const otherOwner = { id: 102, role: "owner" } as const;
type Actor = { id: number; role: string };
type Change = { kind: "publish"; province: string; confirmed: boolean } | { kind: "withdraw" } |
  { kind: "policy"; policy: "open" | "invite" } | { kind: "transfer"; ownerId: number } | { kind: "delete" };
type State = RowDataPacket & { id: number; incarnation: string; revision: number; owner_id: number; name: string;
  policy: "open" | "invite"; province: string | null; approved_by: number | null; gone: number };
const confirmation: Change = { kind: "publish", province: "ha-noi", confirmed: true };
const columns = "id,incarnation,revision,owner_id,name,policy,province,approved_by,gone";
const placeholders = "?,?,?,?,?,?,?,?,?";
const values = (s: State) => [s.id,s.incarnation,s.revision,s.owner_id,s.name,s.policy,s.province,s.approved_by,s.gone];
const same = (a: State | undefined,b: State | undefined) => !!a && !!b &&
  JSON.stringify(values(a)) === JSON.stringify(values(b));

describe.skipIf(!enabled)("private club directory consent MySQL pilot (no app schema)", () => {
  let db: Connection;
  const created = new Set<string>();
  const open = () => {
    // Strict guard repeated at connection boundary; never use DATABASE_URL.
    if (!enabled || process.env.TEST_DATABASE_URL !== exactTestUrl) throw new Error("wrong environment");
    return mysql.createConnection(exactTestUrl);
  };
  const read = async (conn: Connection, schema: string, id: number, lock = false) => {
    const [rows] = await conn.execute<State[]>(`SELECT ${columns} FROM ${schema}.state WHERE id=?${lock ? " FOR UPDATE" : ""}`,[id]);
    return rows[0];
  };
  async function seed(id: number, groupOwner = owner.id, policy: "open" | "invite" = "open") {
    const row = { id,incarnation:`synthetic-${id}`,revision:0,owner_id:groupOwner,name:`[Fixture] ${id}`,policy,province:null,approved_by:null,gone:0 } as State;
    await db.beginTransaction();
    try {
      for (const schema of [app,journal]) await db.execute(`INSERT INTO ${schema}.state (${columns}) VALUES (${placeholders})`,values(row));
      await db.commit();
    } catch (error) { await db.rollback(); throw error; }
    return row;
  }
  async function mutate(actor: Actor, id: number, revision: number, request: Change, hooks?: { beforeLock?: () => void; afterLock?: () => Promise<void>; failAfterApp?: boolean }) {
    const conn = await open();
    try {
      await conn.beginTransaction();
      hooks?.beforeLock?.();
      // Lock ordering is always app group then journal head. The diagnostic
      // head namespace is separate from the app snapshot, but same DB service.
      const group=await read(conn,app,id,true);
      const head=await read(conn,journal,id,true);
      if (!group || !head || group.gone || !same(group,head)) { await conn.rollback(); return "unverified"; }
      if (group.owner_id !== actor.id || actor.role !== "owner") { await conn.rollback(); return "forbidden"; }
      if (group.revision !== revision) { await conn.rollback(); return "stale"; }
      await hooks?.afterLock?.();
      const next={...group,revision:group.revision+1};
      switch(request.kind) {
        case "publish":
          if (request.confirmed !== true || !provinceName(request.province) || group.policy !== "open") { await conn.rollback(); return "invalid"; }
          next.province=request.province;next.approved_by=actor.id; break;
        case "withdraw":next.province=null;next.approved_by=null;break;
        case "policy":next.policy=request.policy;if(request.policy==="invite"){next.province=null;next.approved_by=null;}break;
        case "transfer":next.owner_id=request.ownerId;next.province=null;next.approved_by=null;break;
        case "delete":next.gone=1;next.province=null;next.approved_by=null;break;
      }
      if (next.gone) await conn.execute(`DELETE FROM ${app}.state WHERE id=?`,[id]);
      else await conn.execute(`UPDATE ${app}.state SET revision=?,owner_id=?,policy=?,province=?,approved_by=?,gone=? WHERE id=?`,
        [next.revision,next.owner_id,next.policy,next.province,next.approved_by,next.gone,id]);
      if (hooks?.failAfterApp) throw new Error("synthetic transaction fault");
      await conn.execute(`UPDATE ${journal}.state SET revision=?,owner_id=?,policy=?,province=?,approved_by=?,gone=? WHERE id=?`,
        [next.revision,next.owner_id,next.policy,next.province,next.approved_by,next.gone,id]);
      await conn.commit();
      return "committed";
    } catch(error) { await conn.rollback(); throw error; } finally { await conn.end(); }
  }
  async function directory(province: string, viewer: number) {
    if (!provinceName(province)) return [];
    // Fresh statement/connection, no client/network cache. Matching head makes
    // an old app-only snapshot fail closed even if its old consent still exists.
    const conn=await open();
    try {
      const [rows] = await conn.execute<(RowDataPacket & { id: number; name: string; province: string })[]>(
        `SELECT g.id,g.name,g.province FROM ${app}.state g JOIN ${journal}.state h
          ON h.id=g.id AND h.incarnation=g.incarnation AND h.revision=g.revision
          AND h.owner_id=g.owner_id AND h.name=g.name AND h.policy=g.policy
          AND h.province=g.province AND h.approved_by=g.approved_by AND h.gone=0
          WHERE g.gone=0 AND g.policy='open' AND g.approved_by=g.owner_id AND g.province=?
          AND NOT EXISTS (SELECT 1 FROM ${app}.blocks b WHERE (b.a=? AND b.b=g.owner_id) OR (b.b=? AND b.a=g.owner_id))
          ORDER BY g.id LIMIT 20`, [province,viewer,viewer]);
      return rows.map(row => ({id:row.id,name:row.name,province:row.province,href:`/community/g/${row.id}`}));
    } finally { await conn.end(); }
  }
  async function replayFixture(id: number) {
    // Synthetic only: journal test rows are the full fake authoritative state.
    // In production a durable independent authenticated journal and account/
    // membership lifecycle reconciliation must precede promoting a restore.
    await db.beginTransaction();
    try {
      const group=await read(db,app,id,true); const head=await read(db,journal,id,true);
      if(!head) throw new Error("missing authoritative head");
      if(group) await db.execute(`DELETE FROM ${app}.state WHERE id=?`,[id]);
      if(!head.gone) await db.execute(`INSERT INTO ${app}.state (${columns}) VALUES(${placeholders})`,values(head));
      await db.commit();
    }catch(error){await db.rollback();throw error;}
  }
  async function canPromote(id: number) {
    const group=await read(db,app,id);const head=await read(db,journal,id);
    return !!head && (head.gone ? !group : same(group,head));
  }
  async function restoreOld(row: State) {
    await db.beginTransaction();
    try {
      await db.execute(`DELETE FROM ${app}.state WHERE id=?`,[row.id]);
      await db.execute(`INSERT INTO ${app}.state (${columns}) VALUES(${placeholders})`,values(row));
      await db.commit();
    }catch(error){await db.rollback();throw error;}
  }
  beforeAll(async () => {
    db = await open();
    const [versions] = await db.query<(RowDataPacket & { version: string; dbname: string })[]>("SELECT VERSION() version,DATABASE() dbname");
    expect(versions[0].version).toMatch(/^8\.4\./);
    expect(versions[0].dbname).toBe("cfop_test");
    console.log("club consent pilot: actual MySQL",versions[0].version);
    for(const schema of [app,journal]) {
      await db.query(`CREATE DATABASE ${schema}`);
      created.add(schema);
      await db.query(`CREATE TABLE ${schema}.state (
        id INT PRIMARY KEY,incarnation VARCHAR(64) NOT NULL,revision INT UNSIGNED NOT NULL,
        owner_id INT NOT NULL,name VARCHAR(60) NOT NULL,policy ENUM('open','invite') NOT NULL,
        province VARCHAR(32) NULL,approved_by INT NULL,gone TINYINT UNSIGNED NOT NULL,
        INDEX by_province (province,id)
      ) ENGINE=InnoDB`);
    }
    await db.query(`CREATE TABLE ${app}.blocks (a INT NOT NULL,b INT NOT NULL,PRIMARY KEY(a,b)) ENGINE=InnoDB`);
    await db.query(`CREATE TABLE ${app}.profiles (id INT PRIMARY KEY,public_province VARCHAR(32)) ENGINE=InnoDB`);
    await db.execute(`INSERT INTO ${app}.profiles VALUES(101,'da-nang'),(102,'ha-noi')`);
  },30_000);
  afterAll(async () => {
    if (!db) return;
    const failures: unknown[] = [];
    try {
      for(const schema of created) {
        try { await db.query(`DROP DATABASE ${schema}`); }
        catch(error) { failures.push(error); }
      }
    } finally { await db.end(); }
    if (failures.length) throw new Error("Fixture schema cleanup failed");
  },30_000);
  it("ordinary open group and owner's public province never imply a listing; explicit current owner only",async()=>{
    await seed(901);await seed(902,otherOwner.id);await seed(903,owner.id,"invite");
    for(const p of PROVINCES) expect(await directory(p.id,999)).toEqual([]);
    expect(await mutate(otherOwner,901,0,confirmation)).toBe("forbidden");
    expect(await mutate({id:101,role:"admin"},901,0,confirmation)).toBe("forbidden");
    expect(await mutate(owner,901,0,{kind:"publish",province:"abroad",confirmed:true})).toBe("invalid");
    expect(await mutate(owner,901,0,{kind:"publish",province:"ha-noi",confirmed:false})).toBe("invalid");
    expect(await mutate(owner,903,0,confirmation)).toBe("invalid");
    expect(await mutate(owner,901,0,confirmation)).toBe("committed");
    expect(await directory("ha-noi",999)).toEqual([{id:901,name:"[Fixture] 901",province:"ha-noi",href:"/community/g/901"}]);
    expect(await directory("da-nang",999)).toEqual([]);
    await db.execute(`INSERT INTO ${app}.blocks VALUES(999,101),(101,998)`);
    expect(await directory("ha-noi",999)).toEqual([]);expect(await directory("ha-noi",998)).toEqual([]);
    expect((await directory("ha-noi",997)).map(row=>row.id)).toContain(901);
    expect(await mutate(owner,901,1,{kind:"withdraw"})).toBe("committed");
    expect(await directory("ha-noi",997)).toEqual([]);
  });
  it("actual concurrent publish vs withdraw serializes and rejects obsolete revision",async()=>{
    await seed(911);await mutate(owner,911,0,confirmation);
    const outcomes=await Promise.all([mutate(owner,911,1,confirmation),mutate(owner,911,1,{kind:"withdraw"})]);
    expect(outcomes.sort()).toEqual(["committed","stale"]);
    const state=(await read(db,app,911))!;
    expect(state.revision).toBe(2);expect(same(state,await read(db,journal,911))).toBe(true);
    // Eventually owner sees latest revision and explicitly withdraws.
    await expect(mutate(owner,911,2,{kind:"withdraw"})).resolves.toBe("committed");
    expect((await directory("ha-noi",997)).map(row=>row.id)).not.toContain(911);
    expect(await mutate(owner,911,1,confirmation)).toBe("stale");
  });
  it("actual overlapping transfer and stale publish: hold first row lock while second connection attempts",async()=>{
    await seed(921);await mutate(owner,921,0,confirmation);
    let acquired!:()=>void;let release!:()=>void;
    const gotLock=new Promise<void>(r=>{acquired=r;});const hold=new Promise<void>(r=>{release=r;});
    const transfer=mutate(owner,921,1,{kind:"transfer",ownerId:102},{afterLock:async()=>{acquired();await hold;}});
    await Promise.race([gotLock,transfer.then(()=>{throw new Error("no row lock");})]);
    let secondStarted!:()=>void;
    const secondReady=new Promise<void>(r=>{secondStarted=r;});
    let secondFinished=false;
    const stalePublish=mutate(owner,921,1,confirmation,{beforeLock:secondStarted});
    // Wait until the second transaction has actually started before releasing
    // the first lock; a mere delayed connection does not establish overlap.
    void stalePublish.then(()=>{secondFinished=true;},()=>{secondFinished=true;});
    try {
      await Promise.race([secondReady,stalePublish.then(()=>{throw new Error("second transaction did not reach lock");})]);
      await new Promise(r=>setTimeout(r,50));
      expect(secondFinished).toBe(false);
    } finally { release(); }
    expect(await transfer).toBe("committed");expect(await stalePublish).toBe("forbidden");
    expect((await directory("ha-noi",997)).map(row=>row.id)).not.toContain(921);
    await expect(mutate(otherOwner,921,2,{kind:"transfer",ownerId:101})).resolves.toBe("committed");
    expect(await mutate(owner,921,1,confirmation)).toBe("stale");
    expect((await directory("ha-noi",997)).map(row=>row.id)).not.toContain(921);
  });
  it("close/reopen and transaction fault preserve atomic fail-closed consent",async()=>{
    await seed(931);await mutate(owner,931,0,confirmation);
    await expect(mutate(owner,931,1,{kind:"withdraw"},{failAfterApp:true})).rejects.toThrow("synthetic transaction fault");
    expect((await directory("ha-noi",997)).map(row=>row.id)).toContain(931);
    expect((await read(db,app,931))?.revision).toBe(1);expect((await read(db,journal,931))?.revision).toBe(1);
    expect(await mutate(owner,931,1,{kind:"policy",policy:"invite"})).toBe("committed");
    expect(await mutate(owner,931,2,{kind:"policy",policy:"open"})).toBe("committed");
    expect((await directory("ha-noi",997)).map(row=>row.id)).not.toContain(931);
  });
  it("synthetic app-only old snapshot after withdrawal, transfer and deletion cannot revive a listing",async()=>{
    for(const [id,change] of [[941,{kind:"withdraw"}],[942,{kind:"transfer",ownerId:102}],[943,{kind:"delete"}]] as const) {
      await seed(id);await mutate(owner,id,0,confirmation);
      const old=(await read(db,app,id))!;
      expect((await directory("ha-noi",997)).map(row=>row.id)).toContain(id);
      await expect(mutate(owner,id,1,change)).resolves.toBe("committed");
      await restoreOld(old);
      expect(await canPromote(id)).toBe(false);
      expect((await directory("ha-noi",997)).map(row=>row.id)).not.toContain(id);
      expect(await mutate(owner,id,1,confirmation)).toBe("unverified");
      await replayFixture(id);
      expect(await canPromote(id)).toBe(true);
      expect((await directory("ha-noi",997)).map(row=>row.id)).not.toContain(id);
    }
  });
});
