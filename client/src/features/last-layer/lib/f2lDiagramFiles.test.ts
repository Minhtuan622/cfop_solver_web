import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { listCfopCases } from "@/features/cfop/lib/cfopCatalog";
import { caseDiagramSrc } from "./caseDiagramSrc";

const dir = path.resolve(import.meta.dirname, "../../../../public/diagrams/cfop");

describe("hình case F2L", () => {
  // Có nơi vẽ thẳng từ sticker, có nơi nạp file trong public/diagrams; hai đường phải ra cùng một hình.
  it("file vẽ sẵn trùng với hình vẽ từ sticker", () => {
    const cases = listCfopCases({ limit: 10000 }).filter(row => row.family === "f2l");
    expect(cases).toHaveLength(164);
    const stale = cases.filter(row => {
      const file = readFileSync(path.join(dir, `${encodeURIComponent(row.id)}.svg`), "utf8").trim();
      const src = caseDiagramSrc({ state: row.state, caseId: row.id, family: row.family })!;
      return decodeURIComponent(src.slice(src.indexOf(",") + 1)).trim() !== file;
    });
    expect(stale.map(row => row.id)).toEqual([]);
  });
});
