import path from "node:path";
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";
import { beforeAll, describe, expect, it } from "vitest";
import { cfopAccounts, cfopAccountSessions, cfopGroupEvents, cfopGroups, cfopCompetitionRounds, cfopWcaCompetitionLinks, cfopGroupMembers } from "../drizzle/schema";
import type { CompAttempt, CompAttempts } from "../shared/groupComp";
import * as db from "./db";

// Cần MySQL thật vì mock không tái hiện được hai giao dịch chạy chen nhau.
// Chạy: TEST_DATABASE_URL=mysql://root:pw@127.0.0.1:3306/cfop_test pnpm vitest run server/concurrency.mysql.test.ts
const url = process.env.TEST_DATABASE_URL;
// This suite injects statement failures into synthetic fixtures. Never run
// against a production or shared database.
if (url) {
  const parsed = new URL(url);
  if (parsed.protocol !== "mysql:" || !["127.0.0.1", "localhost", "[::1]"].includes(parsed.hostname) || parsed.pathname !== "/cfop_test" || parsed.search || parsed.hash) {
    throw new Error("TEST_DATABASE_URL must target disposable loopback cfop_test");
  }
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
    await migrate(drizzle(connection), { migrationsFolder: path.resolve(import.meta.dirname, "../drizzle") });
    await connection.end();
    process.env.DATABASE_URL = url;
    const handle = await db.requireDb();
    for (let index = 0; index < 4; index += 1) {
      const [result] = await handle.insert(cfopAccounts).values({ email: `c${run}${index}@example.test`, displayName: `Người ${index}`, passwordHash: "x" });
      accounts.push(Number(result.insertId));
    }
    const [group] = await handle.insert(cfopGroups).values({ name: `g${run}`, ownerId: accounts[0]! });
    compId = await db.insertGroupComp({ groupId: Number(group.insertId), name: "Giải", heldOn: "2026-12-26", events: [{ eventId: "333", format: "mo3" }] });
  }, 120_000);

  async function competitor(name: string) {
    await db.addCompCompetitors(compId, [name], 1000);
    return (await db.listCompCompetitors(compId)).find(row => row.name === name)!.id;
  }
  const stored = async (competitorId: number) =>
    (await db.listCompResults(compId)).find(row => row.competitorId === competitorId)?.attempts;
  const save = (competitorId: number, attempts: CompAttempts, base: CompAttempts = empty) =>
    db.saveCompResult({ compId, competitorId, eventId: "333", format: "mo3", attempts, base });

  it("does not let 20 already-joined groups exhaust discovery before eligible clubs", async () => {
    const handle = await db.requireDb();
    const fixtureAccounts: number[] = [], groupIds: number[] = [];
    let viewer = 0, blockedOwner = 0;
    try {
      for (let i = 0; i < 7; i++) {
        const [row] = await handle.insert(cfopAccounts).values({
          email: `discover-${run}-${i}@example.test`, displayName: `Discovery fixture ${i}`, passwordHash: "x",
        });
        fixtureAccounts.push(Number(row.insertId));
      }
      viewer = fixtureAccounts[0]!;
      blockedOwner = fixtureAccounts[6]!;
      const make = async (ownerId: number, label: string, joinPolicy: "open" | "invite" = "open") => {
        const id = await db.createGroup({ ownerId, name: `ZDiscovery-${run}-${label}`, description: "", joinPolicy });
        groupIds.push(id);
        return id;
      };
      const joined: number[] = [];
      for (let i = 0; i < 20; i++) {
        const id = await make(fixtureAccounts[1 + Math.floor(i / 5)]!, `joined-${i}`);
        await db.addGroupMember(id, viewer);
        joined.push(id);
      }
      const open = await make(fixtureAccounts[5]!, "open"), invite = await make(fixtureAccounts[5]!, "invite", "invite");
      const blocked = await make(blockedOwner, "blocked");
      await db.blockAccount(viewer, blockedOwner);
      // Single-character input exercises the indexed prefix path (not ngram).
      const legacy = await db.searchGroups("Z", viewer);
      expect(legacy.map(group => group.id)).toHaveLength(20);
      expect(legacy.every(group => joined.includes(group.id))).toBe(true);
      expect(legacy.some(group => group.id === open || group.id === invite)).toBe(false);
      const found = await db.searchGroups("Z", viewer, 20, true);
      expect(found.map(group => group.id)).toEqual(expect.arrayContaining([open, invite]));
      expect(found.every(group => !joined.includes(group.id) && group.id !== blocked)).toBe(true);
      expect(found.find(group => group.id === invite)?.joinPolicy).toBe("invite");
      expect(found.length).toBeLessThanOrEqual(20);
      // Same account's unfiltered list remains distinct from its discovery list.
      expect(await db.searchGroups("Z", viewer, 20, false)).toEqual(legacy);
      const guest = await db.searchGroups("Z", null, 50, true);
      expect(guest).toEqual(await db.searchGroups("Z", null, 50));
      expect(guest.map(group => group.id)).toEqual(expect.arrayContaining([open, invite, blocked, ...joined]));
      await db.removeGroupMember(joined[0]!, viewer);
      await db.addGroupMember(open, viewer);
      const changed = await db.searchGroups("Z", viewer, 20, true);
      expect(changed.map(group => group.id)).toEqual(expect.arrayContaining([joined[0], invite]));
      expect(changed.some(group => group.id === open || group.id === blocked)).toBe(false);
    } finally {
      if (viewer && blockedOwner) await db.unblockAccount(viewer, blockedOwner);
      for (const id of groupIds) await db.deleteGroup(id);
      for (const id of fixtureAccounts) await handle.delete(cfopAccounts).where(eq(cfopAccounts.id, id));
    }
  }, 20_000);

  it("keeps all 20 future practice sessions visible ahead of recent grace sessions", async () => {
    const [owner, member] = accounts;
    const groupId = await db.createGroup({ ownerId: owner!, name: `schedule-cap-${run}`, description: "", joinPolicy: "open" });
    const now = new Date("2026-01-01T12:00:00.000Z"), hour = 3600000;
    const make = (title: string, offset: number) => db.insertGroupEvent({ groupId, creatorId: owner!, title, place: "", startsAt: new Date(now.getTime() + offset) });
    try {
      await db.addGroupMember(groupId, member!);
      const expired = await make("Expired", -4 * hour), recent = await make("Recent", -hour);
      const future: number[] = [];
      for (let i = 0; i < 20; i++) future.push(await make(`Future ${i+1}`, (i+1) * hour));
      await db.setGroupEventRsvp(future[19]!, member!, true);
      expect(await db.countUpcomingGroupEvents(groupId, now)).toBe(20);
      const full = await db.listUpcomingGroupEvents(groupId, member!, now);
      expect(full.map(row => row.id)).toEqual(future);
      expect(full.at(-1)).toMatchObject({ id: future[19], going: true, goingCount: 2 });
      expect(await db.deleteGroupEvent(future[0]!, {groupId, accountId: owner!})).toBe("ok");
      const available = await db.listUpcomingGroupEvents(groupId, member!, now);
      expect(available.map(row => row.id)).toEqual([recent, ...future.slice(1)]);
      expect(available.some(row => row.id === expired)).toBe(false);
      const atBoundary = await make("At boundary", 0);
      expect(await db.countUpcomingGroupEvents(groupId, now)).toBe(20);
      expect((await db.listUpcomingGroupEvents(groupId, member!, now)).map(row => row.id)).toEqual([atBoundary, ...future.slice(1)]);
    } finally { await db.deleteGroup(groupId); }
  });

  it("hai trọng tài đổi tên hai người thành cùng một tên thì chỉ một người được đổi", async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const a = await competitor(`rename-a-${round}`), b = await competitor(`rename-b-${round}`);
      const wanted = `Đổi tên ${round}`;
      await save(a, [time(10000), null, null]);
      await save(b, [time(11000), null, null]);
      const outcomes = await Promise.all([db.renameCompCompetitor(a,wanted), db.renameCompCompetitor(b,wanted.toLocaleUpperCase("vi"))]);
      const rows = await db.listCompCompetitors(compId);
      expect(rows.filter(row => row.name.toLocaleLowerCase("vi") === wanted.toLocaleLowerCase("vi"))).toHaveLength(1);
      expect([...outcomes].sort()).toEqual(["ok", "taken"]);
      expect(rows.find(row=>row.id===a)?.name).toBe(outcomes[0]==="ok"?wanted:`rename-a-${round}`);
      expect(rows.find(row=>row.id===b)?.name).toBe(outcomes[1]==="ok"?wanted.toLocaleUpperCase("vi"):`rename-b-${round}`);
      expect(await stored(a)).toEqual([time(10000), null, null]);
      expect(await stored(b)).toEqual([time(11000), null, null]);
    }
  });
  it("thêm người và sửa tên đồng thời không tạo hai tên trùng", async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const id=await competitor(`rename-v-add-${round}`), wanted=`Thêm ${round}`;
      const [renamed, added]=await Promise.all([db.renameCompCompetitor(id,wanted),db.addCompCompetitors(compId,[wanted.toLocaleUpperCase("vi")],1000)]);
      const rows=await db.listCompCompetitors(compId);
      expect(rows.filter(row=>row.name.toLocaleLowerCase("vi")===wanted.toLocaleLowerCase("vi"))).toHaveLength(1);
      expect(renamed==="ok"?added===0:renamed==="taken"&&added===1).toBe(true);
    }
  });
  it("đổi hoa thường của chính mình được, người đã bị xoá không thể đổi", async()=>{
    const id=await competitor("Rename self");
    await expect(db.renameCompCompetitor(id,"RENAME SELF")).resolves.toBe("ok");
    expect((await db.findCompCompetitor(id))?.name).toBe("RENAME SELF");
    await db.deleteCompCompetitor(id);
    await expect(db.renameCompCompetitor(id,"New name")).resolves.toBe("gone");
    expect(await db.findCompCompetitor(id)).toBeNull();
  });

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

  it("khách vào phòng Multiplayer: nộp, chat, rời, bị mời ra và bị dọn", async () => {
    const { id } = await db.createCompetitionRoom({ code: `G${run}`.slice(0, 10).toUpperCase(), name: "Phòng", hostAccountId: accounts[0]!, maxPlayers: 3, format: "free", eventId: "333", multiBlindCubes: 2 });
    const joins = await Promise.all([db.joinCompetitionRoomAsGuest(id, "a".repeat(64), "An"), db.joinCompetitionRoomAsGuest(id, "b".repeat(64), "Bình"), db.joinCompetitionRoomAsGuest(id, "c".repeat(64), "Chi")]);
    expect([...joins].sort()).toEqual(["full", "joined", "joined"]);
    const [first] = (await db.listCompetitionMembers(id)).filter(member => member.isGuest);
    expect(first!.accountId).toBeLessThan(0);
    await expect(db.joinCompetitionRoomAsGuest(id, "d".repeat(64), "người 0")).resolves.toBe("full");

    const round = await db.startCompetitionRound(id, 1, "R U");
    await db.submitCompetitionResult({ roundId: round!.id, accountId: first!.accountId, elapsedMs: 12_000, inspectionMs: 0, penalty: "none" });
    await db.createCompetitionMessage({ roomId: id, accountId: first!.accountId, content: "chào" });
    expect(await db.listCompetitionResults(id)).toEqual([expect.objectContaining({ accountId: first!.accountId, displayName: first!.displayName, isGuest: true })]);
    expect(await db.listCompetitionMessages(id)).toEqual([expect.objectContaining({ accountId: first!.accountId, content: "chào", isGuest: true })]);

    const guest = await db.findCompetitionGuest(id, "a".repeat(64));
    if (guest) {
      await db.markCompetitionMemberRemoved(id, -guest.id);
      await expect(db.joinCompetitionRoomAsGuest(id, "a".repeat(64), "An")).resolves.toBe("removed");
    }
    await db.setCompetitionRoomAllowGuests(id, false);
    await expect(db.joinCompetitionRoomAsGuest(id, "e".repeat(64), "Em")).resolves.toBe("closed");

    await db.deleteStaleCompetitionGuests(new Date(Date.now() + 60_000));
    expect((await db.listCompetitionMembers(id)).filter(member => member.isGuest)).toEqual([]);
    expect(await db.listCompetitionResults(id)).toEqual([]);
  });

  it("checks both sides of a WCA suggestion against their live identity and preserves a relinked copy", async () => {
    const handle = await db.requireDb();
    const [viewer, peer] = accounts;
    // Synthetic IDs derived from fixture accounts; no WCA request is made.
    const fakeId = (accountId: number, prefix: string) => prefix + String(accountId).padStart(6, "0").slice(-6);
    const oldId = fakeId(viewer!, "TEST");
    const newId = fakeId(viewer!, "MOCK");
    const peerId = fakeId(peer!, "TEST");
    const contest = { competitionId: `fixture-${run}`, name: "Local fixture", startDate: "2026-12-01" };
    const setIdentity = (id: number, wcaId: string | null) =>
      handle.update(cfopAccounts).set({ wcaId }).where(eq(cfopAccounts.id, id));
    await setIdentity(viewer!, oldId);
    await setIdentity(peer!, peerId);
    await db.saveWcaCompetitionLinks(viewer!, oldId, [contest], 100);
    await db.saveWcaCompetitionLinks(peer!, peerId, [contest], 100);
    expect((await db.sharedCompetitionCandidates(viewer!)).get(peer!)).toEqual([contest]);

    // Simulate a pre-existing stale snapshot after a relink or before unlink
    // cleanup. The old record must be ignored from either direction.
    await setIdentity(viewer!, newId);
    expect((await db.sharedCompetitionCandidates(viewer!)).size).toBe(0);
    expect((await db.sharedCompetitionCandidates(peer!)).has(viewer!)).toBe(false);
    // Late result for the old ID must not overwrite or recreate the copy.
    await db.saveWcaCompetitionLinks(viewer!, oldId, [{ ...contest, name: "Stale response" }], 200);
    expect(await db.findWcaCompetitionSync(viewer!)).toMatchObject({ wcaId: oldId, syncedAt: 100 });
    await db.clearWcaCompetitionLinks(viewer!);
    expect(await db.findWcaCompetitionSync(viewer!)).toBeNull();

    await db.saveWcaCompetitionLinks(viewer!, newId, [contest], 300);
    // Cleanup from an earlier unlink arrives after the new link's sync.
    await db.clearWcaCompetitionLinks(viewer!);
    expect(await db.findWcaCompetitionSync(viewer!)).toMatchObject({ wcaId: newId, syncedAt: 300 });
    expect((await db.sharedCompetitionCandidates(viewer!)).get(peer!)).toEqual([contest]);

    await setIdentity(viewer!, null);
    await db.clearWcaCompetitionLinks(viewer!);
    await db.saveWcaCompetitionLinks(viewer!, newId, [contest], 400);
    expect(await db.findWcaCompetitionSync(viewer!)).toBeNull();
    expect(await handle.select().from(cfopWcaCompetitionLinks).where(eq(cfopWcaCompetitionLinks.accountId, viewer!))).toEqual([]);
    expect((await db.sharedCompetitionCandidates(viewer!)).size).toBe(0);
  });

  it("never repopulates a WCA snapshot when an unlink holds the account row", async () => {
    const handle = await db.requireDb();
    const id = accounts[2]!;
    const wcaId = "TEST" + String(id).padStart(6, "0").slice(-6);
    const contest = { competitionId: `unlink-${run}`, name: "Local fixture", startDate: "2026-12-01" };
    await handle.update(cfopAccounts).set({ wcaId }).where(eq(cfopAccounts.id, id));
    await db.saveWcaCompetitionLinks(id, wcaId, [contest], 100);
    let release!: () => void;
    let locked!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const ready = new Promise<void>(resolve => { locked = resolve; });
    const unlink = handle.transaction(async tx => {
      await tx.update(cfopAccounts).set({ wcaId: null }).where(eq(cfopAccounts.id, id));
      locked();
      await gate;
    });
    // Ensure any unexpected DB error also releases the waiting test.
    await Promise.race([ready, unlink]);
    const staleSave = db.saveWcaCompetitionLinks(id, wcaId, [{ ...contest, name: "Stale response" }], 200);
    release();
    await Promise.all([unlink, staleSave]);
    // Once the unlink commits, no delayed save can alter its old sync row.
    expect(await db.findWcaCompetitionSync(id)).toMatchObject({ wcaId, syncedAt: 100 });
    await db.clearWcaCompetitionLinks(id);
    expect(await db.findWcaCompetitionSync(id)).toBeNull();
    expect(await handle.select().from(cfopWcaCompetitionLinks).where(eq(cfopWcaCompetitionLinks.accountId, id))).toEqual([]);
  });


  it("excludes departed RSVP members from event notices and still lets them cancel", async () => {
    const [owner, departed, active, noRsvp] = accounts;
    const groupId = await db.createGroup({ ownerId: owner!, name: `private-fixture-${run}`, description: "", joinPolicy: "invite" });
    for (const id of [departed!, active!, noRsvp!]) await db.addGroupMember(groupId, id);
    const eventId = await db.insertGroupEvent({ groupId, creatorId: owner!, title: "Fixture session", place: "Fixture location", startsAt: new Date(Date.now() + 86_400_000) });
    await db.setGroupEventRsvp(eventId, departed!, true);
    await db.setGroupEventRsvp(eventId, active!, true);
    expect(await db.groupEventRsvpIdsAfter(eventId, 0, 20)).toEqual([owner!, departed!, active!]);
    await db.removeGroupMember(groupId, departed!);
    expect(await db.groupEventRsvpIdsAfter(eventId, 0, 20)).toEqual([owner!, active!]);
    expect(await db.groupEventNotificationRecipients(eventId, [departed!, active!, noRsvp!], true)).toEqual(new Set([active!]));
    expect(await db.groupEventNotificationRecipients(eventId, [departed!, active!, noRsvp!], false)).toEqual(new Set([active!, noRsvp!]));
    await db.setGroupEventRsvp(eventId, departed!, false);
    expect(await db.groupEventRsvpIdsAfter(eventId, 0, 20)).toEqual([owner!, active!]);
    await db.deleteGroupEvent(eventId, { groupId, accountId: owner! });
    expect(await db.groupEventNotificationRecipients(eventId, [owner!, active!], true)).toEqual(new Set());
  });


  it("round trips precise event references for all three notices and keeps group invites generic", async () => {
    const [owner, member] = accounts;
    const groupId = await db.createGroup({ ownerId: owner!, name: `event-notice-${run}`, description: "", joinPolicy: "open" });
    const eventId = await db.insertGroupEvent({ groupId, creatorId: owner!, title: "Fixture", place: "Club", startsAt: new Date("2027-01-01T12:00:00Z") });
    await db.addGroupMember(groupId, member!);
    const kinds = ["group_event", "event_update", "event_reminder"] as const;
    try {
      for (const kind of kinds) await db.upsertNotifications({ kind, groupKey: `${kind}:${eventId}`, actorId: owner!, refId: eventId, snippet: "fixture" }, [member!]);
      await db.upsertNotifications({ kind: "group_invite", groupKey: `group_invite:${groupId}`, actorId: owner!, refId: groupId, snippet: "fixture" }, [member!]);
      const notices = await db.listNotifications(member!, 100);
      for (const kind of kinds) expect(notices.find(n => n.kind === kind && n.ref.groupId === groupId)?.ref.eventId).toBe(eventId);
      expect(notices.find(n => n.kind === "group_invite" && n.ref.groupId === groupId)?.ref.eventId).toBeUndefined();
      await db.deleteGroupEvent(eventId, { groupId, accountId: owner! });
      expect((await db.listNotifications(member!, 100)).some(n => kinds.some(k => k === n.kind) && n.ref.groupId === groupId)).toBe(false);
    } finally {
      for (const kind of kinds) await db.deleteNotificationGroup(member!, `${kind}:${eventId}`);
      await db.deleteNotificationGroup(member!, `group_invite:${groupId}`);
      await db.deleteGroup(groupId);
    }
  });

  it("account deletion keeps surviving group event RSVP counters consistent", async () => {
    const handle = await db.requireDb();
    const [owner, active] = accounts;
    const [row] = await handle
      .insert(cfopAccounts)
      .values({
        email: `event-delete-${run}@example.test`,
        displayName: "Fixture",
        passwordHash: "x",
      });
    const departing = Number(row.insertId);
    const groupId = await db.createGroup({
      ownerId: owner!,
      name: `Delete ${run}`,
      description: "",
      joinPolicy: "invite",
    });
    await db.addGroupMember(groupId, departing);
    await db.addGroupMember(groupId, active!);
    const event = (creatorId: number, title: string) =>
      db.insertGroupEvent({
        groupId,
        creatorId,
        title,
        place: "",
        startsAt: new Date(Date.now() + 86_400_000),
      });
    const affected = await event(owner!, "Affected"),
      unaffected = await event(owner!, "Unaffected"),
      cascaded = await event(departing, "Cascaded");
    await db.setGroupEventRsvp(affected, departing, true);
    await db.setGroupEventRsvp(affected, active!, true);
    await db.setGroupEventRsvp(cascaded, active!, true);
    expect((await db.findGroupEvent(affected))?.goingCount).toBe(3);
    await db.deleteCfopAccount(departing);
    expect(await db.groupEventRsvpIdsAfter(affected, 0, 20)).toEqual([
      owner!,
      active!,
    ]);
    expect((await db.findGroupEvent(affected))?.goingCount).toBe(2);
    expect((await db.findGroupEvent(unaffected))?.goingCount).toBe(1);
    expect(await db.findGroupEvent(cascaded)).toBeNull();
    await db.deleteCfopAccount(departing);
    expect((await db.findGroupEvent(affected))?.goingCount).toBe(2);
  });

  it("account deletion rolls back event counter delta if account delete fails", async () => {
    const handle = await db.requireDb(),
      owner = accounts[0]!;
    const [row] = await handle
      .insert(cfopAccounts)
      .values({
        email: `event-rollback-${run}@example.test`,
        displayName: "Fixture",
        passwordHash: "x",
      });
    const departing = Number(row.insertId);
    const groupId = await db.createGroup({
      ownerId: owner,
      name: `Rollback ${run}`,
      description: "",
      joinPolicy: "invite",
    });
    await db.addGroupMember(groupId, departing);
    const eventId = await db.insertGroupEvent({
      groupId,
      creatorId: owner,
      title: "Rollback fixture",
      place: "",
      startsAt: new Date(Date.now() + 86_400_000),
    });
    await db.setGroupEventRsvp(eventId, departing, true);
    await handle.execute(
      sql.raw(
        `CREATE TRIGGER fixture_group_rsvp_delete_fault BEFORE DELETE ON cfop_accounts FOR EACH ROW BEGIN IF OLD.id = ${departing} THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='fixture deletion failure'; END IF; END`
      )
    );
    try {
      await expect(db.deleteCfopAccount(departing)).rejects.toThrow();
      expect(await db.findCfopAccountById(departing)).toBeDefined();
      expect((await db.findGroupEvent(eventId))?.goingCount).toBe(2);
      expect(await db.groupEventRsvpIdsAfter(eventId, 0, 20)).toEqual([
        owner,
        departing,
      ]);
    } finally {
      await handle.execute(sql`DROP TRIGGER fixture_group_rsvp_delete_fault`);
    }
    await db.deleteCfopAccount(departing);
    expect((await db.findGroupEvent(eventId))?.goingCount).toBe(1);
  });

  it.each([
    "survivor-join",
    "survivor-leave",
    "departing-join",
    "departing-leave",
    "event-delete",
    "two-account-delete",
  ] as const)(
    "overlapping RSVP/account deletion (%s) preserves event counters or event deletion",
    async kind => {
      const handle = await db.requireDb(),
        owner = accounts[0]!,
        active = accounts[1]!;
      const newAccount = async (suffix: string) =>
        Number(
          (
            await handle
              .insert(cfopAccounts)
              .values({
                email: `event-concurrent-${run}-${kind}-${suffix}@example.test`,
                displayName: "Fixture",
                passwordHash: "x",
              })
          )[0].insertId
        );
      const departing = await newAccount("a"),
        other = kind === "two-account-delete" ? await newAccount("b") : active;
      const groupId = await db.createGroup({
        ownerId: owner,
        name: `Concurrent ${kind}`,
        description: "",
        joinPolicy: "invite",
      });
      await db.addGroupMember(groupId, departing);
      await db.addGroupMember(groupId, other);
      const eventId = await db.insertGroupEvent({
        groupId,
        creatorId: owner,
        title: "Fixture",
        place: "",
        startsAt: new Date(Date.now() + 86_400_000),
      });
      if (kind !== "departing-join")
        await db.setGroupEventRsvp(eventId, departing, true);
      if (kind === "survivor-leave" || kind === "two-account-delete")
        await db.setGroupEventRsvp(eventId, other, true);
      const operations = [
        () => db.deleteCfopAccount(departing),
        () => {
          if (kind === "event-delete")
            return db.deleteGroupEvent(eventId, { groupId, accountId: owner });
          if (kind === "two-account-delete") return db.deleteCfopAccount(other);
          const subject = kind.startsWith("departing-") ? departing : other;
          return db.setGroupEventRsvp(eventId, subject, kind.endsWith("join"));
        },
      ];
      const outcomes = await Promise.allSettled(
        operations.map(operation => operation())
      );
      for (const [i, outcome] of outcomes.entries()) {
        if (outcome.status !== "rejected") continue;
        // The actual account deletion helper must resolve with its own bounded
        // retry; never hide a failing delete by rerunning it in this harness.
        if (i === 0 || kind === "two-account-delete") throw outcome.reason;
        const error = outcome.reason as {
          code?: string;
          errno?: number;
          cause?: { code?: string; errno?: number };
        };
        const deadlock =
          error.code === "ER_LOCK_DEADLOCK" ||
          error.errno === 1213 ||
          error.cause?.code === "ER_LOCK_DEADLOCK" ||
          error.cause?.errno === 1213;
        const deletedFk =
          error.code === "ER_NO_REFERENCED_ROW_2" ||
          error.errno === 1452 ||
          error.cause?.code === "ER_NO_REFERENCED_ROW_2" ||
          error.cause?.errno === 1452;
        // A concurrent RSVP join after the parent was deleted must be rejected by FK.
        if (i === 1 && kind === "departing-join" && deletedFk) continue;
        expect(deadlock).toBe(true);
        try {
          await operations[i]!();
        } catch (retryError) {
          const cause = retryError as typeof error;
          if (!(
            i === 1 &&
            kind === "departing-join" &&
            (cause.code === "ER_NO_REFERENCED_ROW_2" ||
              cause.errno === 1452 ||
              cause.cause?.code === "ER_NO_REFERENCED_ROW_2" ||
              cause.cause?.errno === 1452)
          ))
            throw retryError;
        }
      }
      expect(await db.findCfopAccountById(departing)).toBeUndefined();
      if (kind === "event-delete")
        expect(await db.findGroupEvent(eventId)).toBeNull();
      else {
        expect(await db.groupEventRsvpIdsAfter(eventId, 0, 20)).toEqual(
          kind === "survivor-join" ? [owner, other] : [owner]
        );
        expect((await db.findGroupEvent(eventId))?.goingCount).toBe(
          kind === "survivor-join" ? 2 : 1
        );
      }
      if (kind === "two-account-delete")
        expect(await db.findCfopAccountById(other)).toBeUndefined();
    }
  );

  it("rechecks the live push subscription binding and only removes the matching old registration", async () => {
    const [owner, active] = accounts;
    const groupId = await db.createGroup({ ownerId: owner!, name: `push-binding-${run}`, description: "", joinPolicy: "invite" });
    await db.addGroupMember(groupId, active!);
    const eventId = await db.insertGroupEvent({ groupId, creatorId: owner!, title: "Synthetic practice", place: "Fixture", startsAt: new Date(Date.now() + 86_400_000) });
    await db.setGroupEventRsvp(eventId, active!, true);
    await db.setGroupEventRsvp(eventId, owner!, true);
    const endpoint = `https://push.invalid/fixture-${run}`;
    const prefs = { prefs: "{}", tzOffsetMinutes: 0, locale: "en" as const };
    await db.upsertAlertSubscription({ endpoint, p256dh: "Synthetic", auth: "fixture", accountId: active!, ...prefs });
    const binding = (await db.findAlertSubscription(endpoint))!;
    const snapshot = { id: binding.id, endpoint, p256dh: "Synthetic", auth: "fixture", accountId: active! };
    try {
      expect(await db.isCurrentAlertSubscriptionBinding(binding.id, active!)).toBe(true);
      expect(await db.groupEventNotificationRecipients(eventId, [active!, owner!], true, binding.id)).toEqual(new Set([active!]));
      await db.updateAlertSubscription(endpoint, { ...prefs, accountId: null });
      expect(await db.isCurrentAlertSubscriptionBinding(binding.id, active!)).toBe(false);
      expect(await db.groupEventNotificationRecipients(eventId, [active!], true, binding.id)).toEqual(new Set());
      await db.updateAlertSubscription(endpoint, { ...prefs, accountId: owner! });
      expect(await db.groupEventNotificationRecipients(eventId, [active!, owner!], true, binding.id)).toEqual(new Set([owner!]));
      await db.deleteCommunityAlertSubscriptionIfCurrent(snapshot);
      expect((await db.findAlertSubscription(endpoint))?.accountId).toBe(owner!);
      // Same account, differently cased credential: SQL comparison must be byte exact.
      await db.upsertAlertSubscription({ endpoint, p256dh: "synthetic", auth: "fixture", accountId: owner!, ...prefs });
      await db.deleteCommunityAlertSubscriptionIfCurrent({ ...snapshot, accountId: owner! });
      expect(await db.isCurrentAlertSubscriptionBinding(binding.id, owner!)).toBe(true);
      await db.deleteCommunityAlertSubscriptionIfCurrent({ ...snapshot, accountId: owner!, p256dh: "synthetic" });
      expect(await db.isCurrentAlertSubscriptionBinding(binding.id, owner!)).toBe(false);
      expect(await db.groupEventNotificationRecipients(eventId, [owner!], true, binding.id)).toEqual(new Set());
    } finally { await db.deleteAlertSubscription(endpoint); }
  });

  it("serializes event writes with revocation of creator or admin membership", async () => {
    const handle = await db.requireDb();
    const [owner, creator, admin, regular] = accounts;
    const groupId = await db.createGroup({ ownerId: owner!, name: `atomic-event-${run}`, description: "", joinPolicy: "invite" });
    for (const id of [creator!, admin!, regular!]) await db.addGroupMember(groupId, id);
    await db.setGroupMemberRole(groupId, admin!, "admin");
    const startsAt = new Date(Date.now() + 86_400_000);
    const eventId = await db.insertGroupEvent({ groupId, creatorId: creator!, title: "Private training", place: "Original location", startsAt });
    const actor = (accountId: number) => ({ groupId, accountId });
    const edit = { title: "Managed edit", place: "Updated", startsAt, remindedAt: null };
    await expect(db.updateGroupEvent(eventId, actor(regular!), edit)).resolves.toBe("forbidden");
    await expect(db.updateGroupEvent(eventId, actor(creator!), edit)).resolves.toBe("ok");
    await expect(db.updateGroupEvent(eventId, actor(admin!), edit)).resolves.toBe("ok");
    // Revoke admin after a cached router role check; no permission remains.
    expect(await db.groupRole(groupId, admin!)).toBe("admin");
    await db.setGroupMemberRole(groupId, admin!, "member");
    await expect(db.deleteGroupEvent(eventId, actor(admin!))).resolves.toBe("forbidden");

    // Hold removal open in its transaction before issuing the stale creator's
    // edit. A locking membership read must wait and observe the committed delete.
    expect(await db.groupRole(groupId, creator!)).toBe("member");
    let release!: () => void;
    let locked!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const ready = new Promise<void>(resolve => { locked = resolve; });
    const removal = handle.transaction(async tx => {
      await tx.delete(cfopGroupMembers).where(and(eq(cfopGroupMembers.groupId, groupId), eq(cfopGroupMembers.accountId, creator!)));
      locked();
      await gate;
    });
    await Promise.race([ready, removal]);
    const staleEdit = db.updateGroupEvent(eventId, actor(creator!), { ...edit, title: "Denied edit" });
    release();
    await Promise.all([removal, expect(staleEdit).resolves.toBe("forbidden")]);
    await expect(db.deleteGroupEvent(eventId, actor(creator!))).resolves.toBe("forbidden");
    expect(await db.findGroupEvent(eventId)).toMatchObject({ title: edit.title, place: edit.place });
    await expect(db.updateGroupEvent(eventId, { groupId: groupId + 1, accountId: owner! }, edit)).resolves.toBe("gone");
    await expect(db.deleteGroupEvent(eventId, actor(owner!))).resolves.toBe("ok");
    await expect(db.deleteGroupEvent(eventId, actor(owner!))).resolves.toBe("gone");
  });

  async function sessionFixture(label: string) {
    const handle = await db.requireDb();
    const [r] = await handle.insert(cfopAccounts).values({ email: `integrity-${run}-${label}@example.test`, displayName: "Fixture", passwordHash: "x" });
    const accountId = Number(r.insertId);
    const hash = (suffix: string) => `fixture-${run}-${accountId}-${suffix}`;
    const sessions = () => handle.select().from(cfopAccountSessions).where(eq(cfopAccountSessions.accountId, accountId));
    const issue = (suffix: string, expiresAt = new Date(Date.now() + 60_000)) => db.createCfopAccountSession(accountId, hash(suffix), expiresAt);
    return { handle, accountId, hash, sessions, issue };
  }

  it("account integrity: failed session revocation rolls back administrative lock and retains valid cache", async () => {
    const f = await sessionFixture("lock-fail");
    await f.issue("old");
    expect((await db.findCfopAccountBySessionHash(f.hash("old")))?.id).toBe(f.accountId);
    // Trigger is limited to this synthetic account, always removed.
    await f.handle.execute(sql.raw(`CREATE TRIGGER fixture_lock_revoke_fault BEFORE DELETE ON cfop_account_sessions FOR EACH ROW BEGIN IF OLD.accountId = ${f.accountId} THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='fixture session revocation failure'; END IF; END`));
    try {
      await expect(db.lockAccount(f.accountId, "Fixture only")).rejects.toThrow();
      expect(await db.findAccountLock(f.accountId)).toMatchObject({ lockedAt: null, lockReason: "" });
      expect(await f.sessions()).toHaveLength(1);
      expect((await db.findCfopAccountBySessionHash(f.hash("old")))?.id).toBe(f.accountId);
    } finally { await f.handle.execute(sql`DROP TRIGGER fixture_lock_revoke_fault`); }
    await db.lockAccount(f.accountId, "Fixture retry");
    expect(await f.sessions()).toEqual([]);
    expect(await db.findCfopAccountBySessionHash(f.hash("old"))).toBeNull();
    await db.unlockAccount(f.accountId);
    expect(await db.findCfopAccountBySessionHash(f.hash("old"))).toBeNull();
  });

  it("account integrity: issuing a session for a locked account cannot create a session that survives unlock", async () => {
    const f = await sessionFixture("locked-issue");
    await db.lockAccount(f.accountId, "Fixture only");
    await expect(f.issue("late")).rejects.toMatchObject({ code: "ACCOUNT_LOCKED" });
    expect(await f.sessions()).toEqual([]);
    await db.unlockAccount(f.accountId);
    expect(await db.findCfopAccountBySessionHash(f.hash("late"))).toBeNull();
    await f.issue("fresh");
    expect((await db.findCfopAccountBySessionHash(f.hash("fresh")))?.id).toBe(f.accountId);
  });

  function accountBarrier() {
    let resolve!: () => void;
    const promise = new Promise<void>(done => { resolve = done; });
    return { promise, resolve };
  }
  async function waitForAccountRowHeld(f: Awaited<ReturnType<typeof sessionFixture>>) {
    for (let attempt = 0; attempt < 50; attempt++) {
      try {
        await f.handle.transaction(async tx => {
          await tx.select().from(cfopAccounts).where(eq(cfopAccounts.id, f.accountId)).for("update", { noWait: true });
        });
      } catch (error) {
        const e = error as { code?: string; errno?: number; cause?: { code?: string; errno?: number } };
        if (e.code === "ER_LOCK_NOWAIT" || e.errno === 3572 || e.cause?.code === "ER_LOCK_NOWAIT" || e.cause?.errno === 3572) return;
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    throw new Error("Expected writer to hold account row before session mutation");
  }

  it.each(["lock-first", "issue-first"] as const)("account integrity: real account-row serialization of lock and session issuance (%s)", async order => {
    const f = await sessionFixture(order);
    // Hold existing session on a third connection, forcing the first actual
    // helper to wait there while already owning the parent account row.
    await f.issue("old", new Date(Date.now() + (order === "issue-first" ? -60_000 : 60_000)));
    const entered = accountBarrier(), release = accountBarrier();
    const held = f.handle.transaction(async tx => {
      await tx.select().from(cfopAccountSessions).where(eq(cfopAccountSessions.accountId, f.accountId)).for("update");
      entered.resolve();
      await release.promise;
    });
    await entered.promise;
    const first = order === "lock-first" ? db.lockAccount(f.accountId, "Fixture") : f.issue("new");
    // Attach handler immediately even if the assertion fails.
    const firstOutcome = Promise.allSettled([first]);
    let secondOutcome: Promise<PromiseSettledResult<void>[]> | undefined;
    try {
      await waitForAccountRowHeld(f);
      let done = false;
      const second = (order === "lock-first" ? f.issue("new") : db.lockAccount(f.accountId, "Fixture"))
        .finally(() => { done = true; });
      secondOutcome = Promise.allSettled([second]);
      await new Promise(resolve => setTimeout(resolve, 75));
      expect(done).toBe(false);
      release.resolve();
      expect(await firstOutcome).toMatchObject([{ status: "fulfilled" }]);
      if (order === "lock-first") {
        expect(await secondOutcome).toMatchObject([{ status: "rejected", reason: { code: "ACCOUNT_LOCKED" } }]);
      } else {
        expect(await secondOutcome).toMatchObject([{ status: "fulfilled" }]);
      }
    } finally {
      release.resolve();
      await Promise.allSettled([held, firstOutcome, secondOutcome]);
    }
    expect((await db.findAccountLock(f.accountId))?.lockedAt).not.toBeNull();
    expect(await f.sessions()).toEqual([]);
    await db.unlockAccount(f.accountId);
    expect(await db.findCfopAccountBySessionHash(f.hash("new"))).toBeNull();
  });

  it("account integrity: simultaneous issuance preserves session cap, missing account has typed rejection", async () => {
    const f = await sessionFixture("cap");
    await Promise.all(Array.from({ length: db.MAX_SESSIONS_PER_ACCOUNT + 5 }, (_, i) => f.issue(String(i))));
    expect(await f.sessions()).toHaveLength(db.MAX_SESSIONS_PER_ACCOUNT);
    await db.deleteCfopAccount(f.accountId);
    await expect(f.issue("after-delete")).rejects.toMatchObject({ code: "ACCOUNT_MISSING" });
    expect(await f.sessions()).toEqual([]);
  });

  it.each(["reschedule", "title", "title-case", "place", "place-case", "unchanged"] as const)(
    "group event claim snapshot: overlapping %s cannot consume a newer event",
    async change => {
      const handle=await db.requireDb();
      const owner=accounts[0]!;
      const groupId=await db.createGroup({ownerId:owner,name:`Claim fixture ${change}`,description:"",joinPolicy:"invite"});
      // Fixed future seconds isolate these events from other current-time
      // fixtures and match the MySQL TIMESTAMP precision.
      const now=new Date("2035-01-01T09:00:00.000Z"),hour=3600000;
      const before={startsAt:new Date(now.getTime()+30*60000),title:"Practice",place:"Studio"};
      const next={...before};
      if(change==="reschedule")next.startsAt=new Date(before.startsAt.getTime()+2*hour);
      else if(change==="title")next.title="New Practice";
      else if(change==="title-case")next.title="practice";
      else if(change==="place")next.place="New Studio";
      else if(change==="place-case")next.place="studio";
      const eventId=await db.insertGroupEvent({groupId,creatorId:owner,...before});
      const entered=accountBarrier(),release=accountBarrier();
      const editing=handle.transaction(async tx=>{
        // Actual uncommitted write (even unchanged control locks event row).
        await tx.update(cfopGroupEvents).set({...next,remindedAt:null}).where(eq(cfopGroupEvents.id,eventId));
        entered.resolve();
        await release.promise;
      });
      await Promise.race([entered.promise,editing]);
      let claims:Awaited<ReturnType<typeof db.claimDueGroupEvents>>=[];
      const claiming=db.claimDueGroupEvents(now,hour,100);
      const outcome=Promise.allSettled([claiming]);
      try{
        // MVCC reads old row while independent editor holds X lock.
        expect(await db.findGroupEvent(eventId)).toMatchObject({...before,remindedAt:null});
        // Observe actual claim UPDATE waiting on the row (fixture-only
        // processlist, no production query/credentials). SELECT has run.
        let waiting=false;
        for(let attempt=0;attempt<100;attempt++){
          const [rows]=await handle.execute(sql`SHOW FULL PROCESSLIST`);
          waiting=(rows as unknown as {Info?:string|null}[]).some(r=>typeof r.Info==="string"&&
            /update\s+`?cfop_group_events`?\s+set\s+`?remindedAt`?/i.test(r.Info));
          if(waiting)break;
          await new Promise(r=>setTimeout(r,20));
        }
        expect(waiting).toBe(true);
        release.resolve();
        await editing;
        claims=await claiming;
      }finally{release.resolve();await Promise.allSettled([editing,outcome]);}
      const ours=claims.filter(e=>e.id===eventId);
      const current=await db.findGroupEvent(eventId);
      if(change==="unchanged"){
        expect(ours).toMatchObject([{id:eventId,...before}]);
        expect(current).toMatchObject({...before,remindedAt:now});
      }else{
        expect(ours).toEqual([]);
        expect(current).toMatchObject({...next,remindedAt:null});
      }
      const nextSweep=change==="reschedule"?new Date(now.getTime()+2*hour):now;
      const fresh=(await db.claimDueGroupEvents(nextSweep,hour,100)).filter(e=>e.id===eventId);
      if(change==="unchanged")expect(fresh).toEqual([]);
      else expect(fresh).toMatchObject([{id:eventId,...next}]);
      expect((await db.claimDueGroupEvents(nextSweep,hour,100)).filter(e=>e.id===eventId)).toEqual([]);
      expect((await db.findGroupEvent(eventId))?.remindedAt).toEqual(nextSweep);
    },15000);

  it("group event claim snapshot: an already claimed or deleted event is not returned again",async()=>{
    const handle=await db.requireDb(),owner=accounts[0]!;
    const groupId=await db.createGroup({ownerId:owner,name:"Claim terminal fixture",description:"",joinPolicy:"invite"});
    const now=new Date("2035-02-01T09:00:00.000Z"),hour=3600000;
    const values={groupId,creatorId:owner,title:"Fixture",place:"Studio",startsAt:new Date(now.getTime()+30*60000)};
    const claimed=await db.insertGroupEvent({...values,remindedAt:now});
    const deleted=await db.insertGroupEvent(values);
    await handle.delete(cfopGroupEvents).where(eq(cfopGroupEvents.id,deleted));
    expect((await db.claimDueGroupEvents(now,hour,100)).filter(e=>[claimed,deleted].includes(e.id))).toEqual([]);
  });

  it("WCA discussion exact hashtag does not fold accented aliases or bypass audience", async () => {
    const [owner, member] = accounts;
    const tag = "wca_c__test2027";
    async function post(text: string, tags: string[], groupId?: number) {
      const id = await db.insertFeedPost({ accountId: owner!, kind: "text", details: null, text, dedupeKey: null, ...(groupId ? {groupId} : {}) });
      await db.replaceFeedTags(id!, tags);
      return id!;
    }
    const publicPost = await post("Fixture public", [tag]);
    const alias = await post("Fixture accent alias", ["wca_c__tést2027"]);
    const hidden = await post("Fixture hidden", [tag]);
    await db.setContentHidden("post", hidden, true);
    const group = await db.createGroup({ownerId:owner!,name:"Fixture invite topic",description:"",joinPolicy:"invite"});
    await db.addGroupMember(group,member!);
    const privatePost = await post("Fixture invite-only", [tag], group);
    const guest = await db.listFeedPosts({kind:"tag",tag,viewerId:null},null,100);
    expect(guest.map(row=>row.id)).toContain(publicPost);
    expect(guest.map(row=>row.id)).not.toContain(alias);
    expect(guest.map(row=>row.id)).not.toContain(hidden);
    expect(guest.map(row=>row.id)).not.toContain(privatePost);
    const signed = await db.listFeedPosts({kind:"tag",tag,viewerId:member!},null,100);
    expect(signed.map(row=>row.id)).toContain(privatePost);
    expect(signed.map(row=>row.id)).not.toContain(alias);
    expect(signed.map(row=>row.id)).not.toContain(hidden);
  });

  it("disjoint privacy edits from independent callers preserve province withdrawal and other fields", async () => {
    // Uses this suite's guarded disposable MySQL service only. Each account
    // and follow record below is a fresh synthetic fixture.
    const handle = await db.requireDb();
    const [owner] = await handle.insert(cfopAccounts).values({
      email: `privacy-owner-${run}@example.test`, displayName: "Privacy fixture", passwordHash: "x",
      province: "ha-noi", isPrivate: true, messagePolicy: "everyone", activityVisibility: "nobody",
      autoPostAchievements: false,
    });
    const [follower] = await handle.insert(cfopAccounts).values({
      email: `privacy-follower-${run}@example.test`, displayName: "Pending follower", passwordHash: "x",
    });
    const id = Number(owner.insertId), followerId = Number(follower.insertId);
    await db.saveFollow(followerId, id, true);
    const { appRouter } = await import("./routers");
    const caller = (remoteAddress: string) => appRouter.createCaller({
      cfopAccount: { id },
      req: { headers: {}, socket: { remoteAddress } },
      res: { setHeader: () => {} },
    } as unknown as import("./_core/context").TrpcContext).social;
    const first = caller("10.2.1.1");
    const second = caller("10.2.1.2");
    try {
      expect(await first.privacy()).toMatchObject({ province: "ha-noi", messagePolicy: "everyone" });
      expect(await second.privacy()).toMatchObject({ province: "ha-noi", messagePolicy: "everyone" });
      // The second caller had read the old province. Its unrelated edit
      // arriving after the withdrawal must not write that older column.
      await first.updatePrivacy({ province: "" });
      expect(await second.updatePrivacy({ messagePolicy: "friends" })).toMatchObject({
        province: "", messagePolicy: "friends", isPrivate: true,
        activityVisibility: "nobody", autoPostAchievements: false,
      });
      for (let round = 0; round < ROUNDS; round += 1) {
        await first.updatePrivacy({ province: "ha-noi", messagePolicy: "everyone" });
        await Promise.all([
          first.updatePrivacy({ province: "" }),
          second.updatePrivacy({ messagePolicy: "friends" }),
        ]);
        expect(await first.privacy()).toMatchObject({
          province: "", messagePolicy: "friends", isPrivate: true,
          activityVisibility: "nobody", autoPostAchievements: false,
        });
        expect((await db.findFollow(followerId, id))?.pending).toBe(true);
      }
      // Older complete requests remain accepted and can omit auto-post.
      // They are still whole snapshots; disjoint-field safety is only for
      // callers using the partial contract.
      await first.updatePrivacy({ province: "", isPrivate: true, messagePolicy: "friends", activityVisibility: "nobody" });
      expect((await first.privacy()).autoPostAchievements).toBe(false);
      expect((await db.findFollow(followerId, id))?.pending).toBe(true);
      // The prior explicit switch-to-public behavior is unchanged.
      await second.updatePrivacy({ isPrivate: false });
      expect((await first.privacy()).isPrivate).toBe(false);
      expect((await db.findFollow(followerId, id))?.pending).toBe(false);
    } finally {
      await handle.delete(cfopAccounts).where(eq(cfopAccounts.id, followerId));
      await handle.delete(cfopAccounts).where(eq(cfopAccounts.id, id));
    }
  });

});
