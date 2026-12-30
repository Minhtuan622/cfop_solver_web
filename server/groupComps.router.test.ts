import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import type { GroupRole } from "../shared/groups";

vi.mock("./db", async () => {
  const comps = await vi.importActual<typeof import("./db/groupComps")>("./db/groupComps");
  const groups = await vi.importActual<typeof import("./db/groups")>("./db/groups");
  const social = await vi.importActual<typeof import("./db/social")>("./db/social");
  return Object.fromEntries(
    Object.entries({ ...social, ...groups, ...comps }).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value])
  );
});

import { appRouter } from "./routers";
import * as db from "./db";

const mocked = vi.mocked(db);

function caller(accountId: number | null) {
  return appRouter.createCaller({
    cfopAccount: accountId === null ? null : { id: accountId },
    req: { headers: {}, socket: { remoteAddress: `10.4.${accountId ?? 0}.1` } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext);
}

const comp = { id: 7, groupId: 5, name: "Giải CLB", heldOn: "2026-12-27", events: [{ eventId: "333" as const, format: "mo3" as const }] };
let roles: Record<number, GroupRole>;

beforeEach(() => {
  vi.clearAllMocks();
  roles = { 1: "owner", 2: "admin", 3: "member" };
  mocked.findGroup.mockResolvedValue({ id: 5, name: "CLB", description: "", joinPolicy: "invite", ownerId: 1, memberCount: 3, createdAt: new Date(0) });
  mocked.groupRole.mockImplementation(async (_groupId, accountId) => roles[accountId] ?? null);
  mocked.isBlockedEitherWay.mockResolvedValue(false);
  mocked.findGroupComp.mockResolvedValue(comp);
  mocked.findCompCompetitor.mockResolvedValue({ id: 11, compId: 7, name: "An" });
  mocked.listCompCompetitors.mockResolvedValue([{ id: 11, name: "An" }]);
  mocked.listCompResults.mockResolvedValue([]);
  mocked.countGroupComps.mockResolvedValue(0);
  mocked.saveCompResult.mockResolvedValue(true);
});

describe("giải CLB: quyền xem và ghi", () => {
  it("rename maps atomic name conflict to existing conflict response", async()=>{
    mocked.renameCompCompetitor.mockResolvedValueOnce("taken");
    await expect(caller(2).groupComps.renameCompetitor({competitorId:11,name:" Bình "})).rejects.toMatchObject({code:"CONFLICT"});
    expect(mocked.renameCompCompetitor).toHaveBeenCalledWith(11,"Bình");
    expect(mocked.listCompCompetitors).not.toHaveBeenCalled();
  });
  it("rename preserves success and rejects a competitor deleted after lookup", async()=>{
    mocked.renameCompCompetitor.mockResolvedValueOnce("ok");
    await expect(caller(1).groupComps.renameCompetitor({competitorId:11,name:"An"})).resolves.toEqual({success:true});
    mocked.renameCompCompetitor.mockResolvedValueOnce("gone");
    await expect(caller(2).groupComps.renameCompetitor({competitorId:11,name:"Bình"})).rejects.toMatchObject({code:"NOT_FOUND"});
  });
  it("ordinary member cannot rename competitor", async()=>{
    await expect(caller(3).groupComps.renameCompetitor({competitorId:11,name:"Bình"})).rejects.toMatchObject({code:"FORBIDDEN"});
    expect(mocked.renameCompCompetitor).not.toHaveBeenCalled();
  });
  it("nhóm cần lời mời thì chỉ thành viên xem được giải", async () => {
    await expect(caller(null).groupComps.get({ compId: 7 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(9).groupComps.list({ groupId: 5 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(3).groupComps.get({ compId: 7 })).resolves.toMatchObject({ canManage: false, competitors: [{ id: 11, name: "An" }] });
  });

  it("thành viên thường không tạo giải và không nhập giờ được", async () => {
    await expect(caller(3).groupComps.create({ groupId: 5, name: "Giải", heldOn: "2026-12-27", events: [{ eventId: "333", format: "ao5" }] }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(3).groupComps.saveResult({ competitorId: 11, eventId: "333", attempts: [{ ms: 12_000, penalty: "none" }] }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocked.saveCompResult).not.toHaveBeenCalled();
  });

  it("quản trị viên nhập giờ, số ô theo thể thức của nội dung", async () => {
    await caller(2).groupComps.saveResult({ competitorId: 11, eventId: "333", format: "mo3", attempts: [{ ms: 999, penalty: "DNF" }, null, null], base: [null, null, null] });
    expect(mocked.saveCompResult).toHaveBeenCalledWith({ compId: 7, competitorId: 11, eventId: "333", format: "mo3", attempts: [{ ms: 0, penalty: "DNF" }, null, null], base: [null, null, null] });
    mocked.saveCompResult.mockResolvedValueOnce(false);
    await expect(caller(2).groupComps.saveResult({ competitorId: 11, eventId: "333", format: "mo3", attempts: [{ ms: 9_000, penalty: "none" }, null, null], base: [null, null, null] })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(caller(2).groupComps.saveResult({ competitorId: 11, eventId: "333", attempts: [null] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(2).groupComps.saveResult({ competitorId: 11, eventId: "222", attempts: [null], base: [] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });


  it("không ghi khi thể thức thay đổi, kể cả Mo3 và Bo3 đều có ba ô", async () => {
    const base = [null, null, null];
    const attempts = [{ ms: 9000, penalty: "none" as const }, null, null];
    await expect(caller(2).groupComps.saveResult({ competitorId: 11, eventId: "333", format: "bo3", attempts, base })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(2).groupComps.saveResult({ competitorId: 11, eventId: "333", attempts, base })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(2).groupComps.saveResult({ competitorId: 11, eventId: "333", format: "mo3", attempts: [...attempts, null, null], base })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.saveCompResult).not.toHaveBeenCalled();
    mocked.saveCompResult.mockResolvedValueOnce("stale");
    await expect(caller(2).groupComps.saveResult({ competitorId: 11, eventId: "333", format: "mo3", attempts, base })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("thêm người thi vượt giới hạn thì báo lỗi", async () => {
    mocked.addCompCompetitors.mockResolvedValueOnce(1);
    await expect(caller(1).groupComps.addCompetitors({ compId: 7, names: ["an", " Bình "] })).resolves.toEqual({ added: 1 });
    expect(mocked.addCompCompetitors).toHaveBeenCalledWith(7, ["an", "Bình"], 100);
    mocked.addCompCompetitors.mockResolvedValueOnce(null);
    await expect(caller(1).groupComps.addCompetitors({ compId: 7, names: ["Chi"] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});

it("readable competition results return existing audience; private guests read no participant data", async () => {
  await expect(caller(null).groupComps.get({ compId: 7 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(mocked.listCompCompetitors).not.toHaveBeenCalled();
  expect(mocked.listCompResults).not.toHaveBeenCalled();
  await expect(caller(1).groupComps.get({ compId: 7 })).resolves.toMatchObject({ groupJoinPolicy: "invite", canManage: true });
  await expect(caller(3).groupComps.get({ compId: 7 })).resolves.toMatchObject({ groupJoinPolicy: "invite", canManage: false });
});

describe("Club competition calendar date integrity", () => {
  const events = [{ eventId: "333" as const, format: "ao5" as const }];

  const invalidDates = [
    "2026-02-29", "1900-02-29", "2026-04-31", "2026-13-01",
    "2026-01-00", "2026-00-01", "2026-01-32", "2026-2-01",
    "2026-02-1", " 2026-12-27", "2026-12-27 ", "2026-12-27\n",
  ];
  it.each(invalidDates)("create rejects invalid heldOn %j before persistence", async heldOn => {
    await expect(caller(2).groupComps.create({ groupId: 5, name: "Giải", heldOn, events }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.insertGroupComp).not.toHaveBeenCalled();
  });
  it.each(invalidDates)("update rejects invalid heldOn %j before persistence", async heldOn => {
    await expect(caller(2).groupComps.update({ compId: 7, name: "Giải", heldOn, events }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.updateGroupComp).not.toHaveBeenCalled();
  });

  it.each(["2026-12-27", "2028-02-29", "2000-02-29", "1900-02-28", "0000-02-29", "0001-01-01", "0099-12-31"])
    ("preserves exact valid ISO heldOn %s in create and update", async heldOn => {
      const values = { name: "Giải", heldOn, events };
      mocked.insertGroupComp.mockResolvedValue(7);
      await expect(caller(2).groupComps.create({ groupId: 5, ...values })).resolves.toEqual({ id: 7 });
      expect(mocked.insertGroupComp).toHaveBeenCalledWith({ groupId: 5, ...values });
      await expect(caller(2).groupComps.update({ compId: 7, ...values })).resolves.toEqual({ success: true });
      expect(mocked.updateGroupComp).toHaveBeenCalledWith(7, values);
    });
});
