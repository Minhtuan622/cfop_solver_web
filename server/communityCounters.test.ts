import { beforeEach, describe, expect, it, vi } from "vitest";

const updates: { table: unknown; set: Record<string, unknown> }[] = [];
let selectRows: { id: number }[][] = [];

const fakeDb = {
  update(table: unknown) {
    return {
      set(set: Record<string, unknown>) {
        return { where: async () => { updates.push({ table, set }); } };
      },
    };
  },
  select() {
    const rows = selectRows.shift() ?? [];
    const chain = { from: () => chain, where: () => chain, limit: async () => rows };
    return chain;
  },
};

vi.mock("./db/core", () => ({ requireDb: async () => fakeDb, getDb: async () => fakeDb }));

const { recountGroupMembers, recountPostComments } = await import("./db/counters");
const { homeFeedAuthorIds, homeFeedGroupIds, HOME_AUTHOR_LIMIT } = await import("./db/feed");
const schema = await import("../drizzle/schema");

beforeEach(() => {
  updates.length = 0;
  selectRows = [];
});

describe("đếm lại số đếm lưu sẵn", () => {
  it("không chạm db khi không có gì để đếm", async () => {
    await recountPostComments([]);
    await recountGroupMembers([]);
    expect(updates).toHaveLength(0);
  });

  it("gộp id trùng và chia thành từng lô 500", async () => {
    const ids = Array.from({ length: 1200 }, (_, i) => i + 1);
    await recountPostComments([...ids, 1, 2, 3]);
    expect(updates).toHaveLength(3);
    expect(updates.every(row => row.table === schema.cfopFeedPosts && "commentCount" in row.set)).toBe(true);
  });

  it("đếm lại thành viên trên bảng nhóm", async () => {
    await recountGroupMembers([7, 7]);
    expect(updates).toEqual([{ table: schema.cfopGroups, set: { memberCount: expect.anything() } }]);
  });
});

describe("người có bài trên bảng tin", () => {
  it("gồm chính mình, bạn bè và người mình theo dõi, không trùng", async () => {
    selectRows = [[{ id: 2 }, { id: 3 }], [{ id: 3 }, { id: 4 }, { id: 1 }]];
    expect(await homeFeedAuthorIds(1)).toEqual([1, 2, 3, 4]);
  });

  it("có trần số người", async () => {
    selectRows = [Array.from({ length: HOME_AUTHOR_LIMIT }, (_, i) => ({ id: i + 2 })), [{ id: 999_999 }]];
    const ids = await homeFeedAuthorIds(1);
    expect(ids).toHaveLength(HOME_AUTHOR_LIMIT);
    expect(ids[0]).toBe(1);
  });
});

describe("nhóm có bài trên bảng tin", () => {
  it("là các nhóm mình đang ở", async () => {
    selectRows = [[{ id: 7 }, { id: 9 }]];
    expect(await homeFeedGroupIds(1)).toEqual([7, 9]);
  });
});
