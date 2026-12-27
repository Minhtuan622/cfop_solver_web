import { beforeEach, describe, expect, it, vi } from "vitest";
import { drizzle } from "drizzle-orm/mysql2";

vi.mock("./db/core", () => ({ requireDb: vi.fn() }));
import { requireDb } from "./db/core";
import { clearWcaCompetitionLinks, saveWcaCompetitionLinks, sharedCompetitionCandidates } from "./db/suggestions";

const reads: unknown[][][] = [];
const queries: Array<{ sql: string; params: unknown[] }> = [];
const query = vi.fn(async (statement: string | { sql: string }, params: unknown[] = []) => {
  const sql = typeof statement === "string" ? statement : statement.sql;
  queries.push({ sql, params });
  if (/^select\b/i.test(sql)) return [reads.shift() ?? [], []];
  return [{ affectedRows: 1, insertId: 1 }, []];
});
const contest = { competitionId: "LocalFixture", name: "Local fixture", startDate: "2026-12-01" };
const sqls = () => queries.map(({ sql }) => sql);

beforeEach(() => {
  reads.length = 0;
  queries.length = 0;
  vi.clearAllMocks();
  // Real Drizzle serialization with a fake MySQL driver: no network or data writes.
  const db = drizzle({ client: { query } as never });
  vi.mocked(requireDb).mockResolvedValue(db as Awaited<ReturnType<typeof requireDb>>);
});

describe("WCA suggestion cache identity guard", () => {
  it.each([null, "MOCK000001"])("does not mutate cached rows for an unlinked/relinked account (%s)", async current => {
    reads.push([[current, null]]);
    await saveWcaCompetitionLinks(1, "TEST000001", [contest], 200);
    expect(sqls().find(sql => /^select/.test(sql))).toContain("for update");
    expect(sqls().filter(sql => /^(delete|insert|update)\b/i.test(sql))).toEqual([]);
  });

  it("checks the account under a lock before replacing a valid copy", async () => {
    reads.push([["TEST000001", null]]);
    await saveWcaCompetitionLinks(1, "TEST000001", [contest], 200);
    const list = sqls();
    const lockIndex = list.findIndex(sql => sql.includes("for update"));
    const deleteIndex = list.findIndex(sql => /^delete/.test(sql));
    expect(lockIndex).toBeGreaterThanOrEqual(0);
    expect(deleteIndex).toBeGreaterThan(lockIndex);
    expect(list.some(sql => /^insert into `cfop_wca_competition_syncs`/.test(sql))).toBe(true);
  });

  it("does not clear a fresh copy for a relinked account but clears an unlinked account", async () => {
    reads.push([["MOCK000001"]], [["MOCK000001"]]);
    await clearWcaCompetitionLinks(1);
    expect(sqls().filter(sql => /^delete/.test(sql))).toEqual([]);
    reads.push([[null]], [["MOCK000001"]]);
    await clearWcaCompetitionLinks(1);
    expect(sqls().filter(sql => /^delete/.test(sql))).toHaveLength(2);
  });

  it("emits a symmetric live identity join for both the viewer and candidate", async () => {
    reads.push([[2, contest.competitionId, contest.name, contest.startDate]]);
    expect((await sharedCompetitionCandidates(1)).get(2)).toEqual([contest]);
    const [{ sql, params }] = queries;
    expect(sql.match(/inner join `cfop_wca_competition_syncs`/g)).toHaveLength(2);
    expect(sql.match(/`cfop_accounts`\.`wcaId` = `cfop_wca_competition_syncs`\.`wcaId`/g)).toHaveLength(2);
    expect(params.filter(value => value === 1)).toHaveLength(2);
  });
});
