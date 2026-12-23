import type { SQL } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { describe, expect, it, vi } from "vitest";

const captured = vi.hoisted(() => ({ where: null as unknown }));
vi.mock("./db/core", () => {
  const chain = {
    from: () => chain,
    innerJoin: () => chain,
    leftJoin: () => chain,
    where: (condition: unknown) => {
      captured.where = condition;
      return chain;
    },
    limit: async () => [],
  };
  return { requireDb: async () => ({ select: () => chain }) };
});

import { findFeedImageForServing } from "./db/feed";

async function whereFor(viewerId: number | null) {
  await findFeedImageForServing("abcdefghijklmnopqrstuv", viewerId);
  return new MySqlDialect().sqlToQuery(captured.where as SQL);
}

describe("quyền mở ảnh bảng tin trong câu truy vấn", () => {
  it("khách chỉ lấy được ảnh bài công khai hay trong nhóm mở", async () => {
    const { sql, params } = await whereFor(null);
    expect(sql).toContain("`cfop_groups`.`joinPolicy` = ?");
    expect(sql).toContain("`cfop_accounts`.`isPrivate` = ?");
    expect(sql).not.toContain("cfop_group_members");
    expect(params).toContain("open");
  });

  it("người đăng nhập thêm được ảnh trong nhóm mình đang ở", async () => {
    const { sql, params } = await whereFor(42);
    expect(sql).toContain("cfop_group_members");
    expect(sql).toContain("cfop_social_blocks");
    expect(params).toContain(42);
  });
});
