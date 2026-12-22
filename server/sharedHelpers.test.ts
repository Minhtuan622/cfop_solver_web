import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = new URL("../client/src/", import.meta.url);
const sources = (dir: URL): [string, string][] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.isDirectory()) return sources(new URL(`${entry.name}/`, dir));
    const file = new URL(entry.name, dir);
    if (!/\.tsx?$/.test(entry.name) || entry.name.includes(".test.")) return [];
    return [[file.href.slice(src.href.length), readFileSync(file, "utf8")] as [string, string]];
  });

const using = (pattern: RegExp, allowed: (name: string) => boolean) =>
  sources(src)
    .filter(([name, code]) => !allowed(name) && pattern.test(code))
    .map(([name]) => name);

describe("chức năng dùng chung không chép lại mỗi nơi một kiểu", () => {
  it("chép chữ đi qua lib/copyText (có cách dự phòng cho trình duyệt trong app)", () => {
    const allowed = (name: string) => name === "lib/copyText.ts" || name === "lib/share.ts" || name.startsWith("features/community/");
    expect(using(/clipboard\??\.writeText/, allowed)).toEqual([]);
  });
});
