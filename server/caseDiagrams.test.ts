import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { listCfopCases } from "../client/src/features/cfop/lib/cfopCatalog";
import { caseDiagramSvg } from "../client/src/features/last-layer/lib/caseDiagram";
import { listLastLayerDirectCases } from "../client/src/features/last-layer/lib/directCaseCatalog";
import { listTwoByTwoCases } from "../client/src/features/twoByTwo/lib/twoByTwoCatalog";

const src = new URL("../client/src/", import.meta.url);
const sources = (dir: URL): [string, string][] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.isDirectory()) return sources(new URL(`${entry.name}/`, dir));
    const file = new URL(entry.name, dir);
    if (!/\.tsx?$/.test(entry.name) || entry.name.includes(".test.")) return [];
    return [[file.href.slice(src.href.length), readFileSync(file, "utf8")] as [string, string]];
  });

describe("hình case chỉ có một nguồn", () => {
  it("không nơi nào tự dựng hình case ngoài component chung", () => {
    const allowed = new Set([
      "features/last-layer/lib/caseDiagram.ts",
      "features/last-layer/lib/caseDiagramSrc.ts",
    ]);
    const offenders = sources(src)
      .filter(([name]) => !allowed.has(name))
      .filter(([, code]) => /\/diagrams\/|\b(caseDiagramSvg|topViewSvg|f2lSvg|cubeStateSvg)\b/.test(code))
      .map(([name]) => name);
    expect(offenders, "Dùng <CaseDiagramImage> thay vì tự vẽ").toEqual([]);
  });

  const lanes = {
    cfop: () => listCfopCases({ limit: 10_000 }),
    twoByTwo: () => listTwoByTwoCases({ limit: 10_000 }),
    lastLayer: () => listLastLayerDirectCases({ limit: 10_000 }),
  };

  it.each(Object.entries(lanes))("file vẽ sẵn của %s trùng với hình vẽ lúc chạy", (lane, list) => {
    const stale = list().filter(row => {
      const file = new URL(`../client/public/diagrams/${lane}/${encodeURIComponent(row.id)}.svg`, import.meta.url);
      return readFileSync(file, "utf8") !== caseDiagramSvg(row.state, { id: row.id, family: row.family });
    });
    expect(stale.map(row => row.id), "Chạy scripts/generate-case-diagrams.mts").toEqual([]);
  });

  it("không hình nào trỏ tới phần đã bị xoá (mở ra sẽ trắng)", () => {
    const root = new URL("../client/public/diagrams/", import.meta.url);
    const broken = readdirSync(root).flatMap(lane =>
      readdirSync(new URL(`${lane}/`, root)).filter(name => {
        const svg = readFileSync(new URL(`${lane}/${encodeURIComponent(name)}`, root), "utf8");
        const ids = new Set(Array.from(svg.matchAll(/\sid="([^"]+)"/g), match => match[1]));
        return Array.from(svg.matchAll(/href="#([^"]+)"|url\(#([^)]+)\)/g)).some(match => !ids.has(match[1] ?? match[2]));
      }),
    );
    expect(broken).toEqual([]);
  });
});
