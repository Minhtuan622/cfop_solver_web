/// <reference types="node" />
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("biểu đồ trang Kết quả", () => {
  it("chỉ HistoryPlots nạp recharts, để trang chưa có lượt giải không phải tải nó", () => {
    const root = join(__dirname, "../components");
    const importers = readdirSync(root).filter(name => !name.includes(".test.") && /from "recharts"/.test(readFileSync(join(root, name), "utf8")));
    expect(importers).toEqual(["HistoryPlots.tsx"]);
    const eager = readdirSync(root).filter(name => /from "\.\/HistoryPlots"/.test(readFileSync(join(root, name), "utf8")));
    expect(eager).toEqual([]);
  });
});
