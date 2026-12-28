import { beforeEach, describe, expect, it, vi } from "vitest";
import { drizzle } from "drizzle-orm/mysql2";

vi.mock("./db/core", () => ({ requireDb: vi.fn(), getDb: vi.fn() }));
import { requireDb } from "./db/core";
import { updateSocialPrivacy } from "./db/social";

const queries: Array<{ sql: string; params: unknown[] }> = [];
let row: unknown[];
const query = vi.fn(
  async (statement: string | { sql: string }, params: unknown[] = []) => {
    const sql = typeof statement === "string" ? statement : statement.sql;
    queries.push({ sql, params });
    if (/^select\b/i.test(sql)) return [[row], []];
    return [{ affectedRows: 1, insertId: 1 }, []];
  }
);
beforeEach(() => {
  vi.clearAllMocks();
  queries.length = 0;
  // Exact findSocialAccount selection order; no real DB/network access.
  row = [
    17,
    "Fixture",
    "",
    null,
    1,
    "",
    "",
    "friends",
    "everyone",
    0,
    "2026-12-28 00:00:00",
  ];
  vi.mocked(requireDb).mockResolvedValue(
    drizzle({ client: { query } as never }) as Awaited<
      ReturnType<typeof requireDb>
    >
  );
});
describe("privacy partial SQL persistence contract (real Drizzle, fake driver)", () => {
  it("writes only the selected message policy and never approves pending follows on a private account", async () => {
    expect(await updateSocialPrivacy(17, { messagePolicy: "friends" })).toEqual(
      {
        province: "",
        isPrivate: true,
        messagePolicy: "friends",
        activityVisibility: "everyone",
        autoPostAchievements: false,
      }
    );
    const writes = queries.filter(q => /^update/i.test(q.sql));
    expect(writes).toHaveLength(1);
    expect(writes[0].sql).toContain(
      "update `cfop_accounts` set `messagePolicy` = ?"
    );
    expect(writes[0].sql).not.toContain("`province` =");
    expect(writes[0].sql).not.toContain("`isPrivate` =");
    expect(writes[0].params.at(-1)).toBe(17);
  });
  it("clears only province and leaves message policy, privacy and pending follows unchanged", async () => {
    await updateSocialPrivacy(17, { province: "" });
    const writes = queries.filter(q => /^update/i.test(q.sql));
    expect(writes).toHaveLength(1);
    expect(writes[0].sql).toContain("set `province` = ?");
    expect(writes[0].sql).not.toContain("`messagePolicy` =");
    expect(writes[0].params[0]).toBe("");
  });
  it("preserves explicit privacy toggles: private never approves, public still does", async () => {
    await updateSocialPrivacy(17, { isPrivate: true });
    expect(queries.filter(q => /^update/i.test(q.sql))).toHaveLength(1);
    queries.length = 0;
    row[4] = 0;
    expect(
      (await updateSocialPrivacy(17, { isPrivate: false }))?.isPrivate
    ).toBe(false);
    const writes = queries.filter(q => /^update/i.test(q.sql));
    expect(writes).toHaveLength(2);
    expect(writes[1].sql).toContain("update `cfop_social_follows`");
    expect(writes[1].sql).toContain("`followeeId` = ?");
    expect(writes[1].params).toContain(17);
  });
  it("continues accepting a legacy full snapshot without auto-post, leaving that omitted field alone", async () => {
    const old = {
      province: "",
      isPrivate: true,
      messagePolicy: "friends" as const,
      activityVisibility: "everyone" as const,
    };
    expect((await updateSocialPrivacy(17, old))?.autoPostAchievements).toBe(
      false
    );
    const writes = queries.filter(q => /^update/i.test(q.sql));
    expect(writes).toHaveLength(1);
    expect(writes[0].sql).toContain("`province` = ?");
    expect(writes[0].sql).toContain("`isPrivate` = ?");
    expect(writes[0].sql).toContain("`messagePolicy` = ?");
    expect(writes[0].sql).toContain("`activityVisibility` = ?");
    expect(writes[0].sql).not.toContain("`autoPostAchievements` =");
  });
});
