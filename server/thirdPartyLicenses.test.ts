import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { THIRD_PARTY_LICENSES } from "../client/src/features/info/data/thirdPartyLicenses";

const pkg = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "..", "package.json"), "utf8")
) as {
  dependencies: Record<string, string>;
};

describe("trang giấy phép bên thứ ba", () => {
  it("có mọi dependency production; thiếu thì chạy `pnpm licenses:gen`", () => {
    const names = new Set(THIRD_PARTY_LICENSES.map(item => item.name));
    const missing = Object.keys(pkg.dependencies).filter(
      name => !names.has(name)
    );
    expect(missing).toEqual([]);
  });

  it("mỗi gói có giấy phép, link (nếu có) là https", () => {
    for (const item of THIRD_PARTY_LICENSES) {
      expect(item.license).not.toBe("");
      if (item.homepage)
        expect(item.homepage.startsWith("https://")).toBe(true);
    }
  });
});
