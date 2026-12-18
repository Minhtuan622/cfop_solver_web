import { readFileSync } from "node:fs";
import path from "node:path";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { describe, expect, it } from "vitest";
import { cfopAccounts } from "../drizzle/schema";
import { containsText, fulltextPhrase } from "./db/social";

const dialect = new MySqlDialect();

describe("tìm theo chữ giữa tên", () => {
  it("tạo cụm từ tìm liền nhau, bỏ ngoặc kép người dùng gõ", () => {
    expect(fulltextPhrase("uấn")).toBe('"uấn"');
    expect(fulltextPhrase('  minh   "tuấn" ')).toBe('"minh tuấn"');
    expect(fulltextPhrase("+abc* -x")).toBe('"+abc* -x"');
  });

  it("dưới 2 ký tự thì không dùng index ngram được", () => {
    expect(fulltextPhrase("a")).toBeNull();
    expect(fulltextPhrase(' " a " ')).toBeNull();
    expect(containsText(cfopAccounts.displayName, "a")).toBeNull();
  });

  it("đi theo MATCH ... AGAINST thay vì LIKE '%...%', chữ người dùng gõ là tham số", () => {
    const query = dialect.sqlToQuery(containsText(cfopAccounts.displayName, "uấn")!);
    expect(query.sql).toBe("match(`cfop_accounts`.`displayName`) against (? in boolean mode)");
    expect(query.params).toEqual(['"uấn"']);
  });

  it("migration tạo index FULLTEXT ngram và tắt stopword lúc tạo", () => {
    const migration = readFileSync(path.resolve(import.meta.dirname, "..", "drizzle", "0046_people_search_ngram.sql"), "utf8");
    const disable = migration.indexOf("SET SESSION innodb_ft_enable_stopword = OFF");
    expect(disable).toBeGreaterThanOrEqual(0);
    expect(migration.indexOf("ON `cfop_accounts` (`displayName`) WITH PARSER ngram")).toBeGreaterThan(disable);
    expect(migration.indexOf("ON `cfop_groups` (`name`) WITH PARSER ngram")).toBeGreaterThan(disable);
  });
});
