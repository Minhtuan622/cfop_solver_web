import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("database local", () => {
  it("dùng MySQL khi migration cần parser ngram", () => {
    const needsNgram = readdirSync("drizzle")
      .filter(name => name.endsWith(".sql"))
      .some(name => read(`drizzle/${name}`).includes("WITH PARSER ngram"));
    expect(needsNgram).toBe(true);
    expect(read("compose.local.yaml")).toMatch(/image: mysql:8/);
  });
});
