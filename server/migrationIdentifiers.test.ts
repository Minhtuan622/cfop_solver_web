import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const drizzleDir = resolve(import.meta.dirname, "..", "drizzle");

describe("migration SQL", () => {
  it("không dùng tên constraint hoặc index dài quá 64 ký tự (giới hạn của MySQL)", () => {
    const tooLong: string[] = [];
    for (const file of readdirSync(drizzleDir).filter(name => name.endsWith(".sql"))) {
      const sql = readFileSync(resolve(drizzleDir, file), "utf8");
      for (const match of sql.matchAll(/(?:CONSTRAINT|INDEX)\s+`([^`]+)`/g)) {
        if (match[1].length > 64) tooLong.push(`${file}: ${match[1]}`);
      }
    }
    expect(tooLong).toEqual([]);
  });
});
