import { mkdirSync, writeFileSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { listLastLayerDirectCases } from "../client/src/features/last-layer/lib/directCaseCatalog";
import { listTwoByTwoCases } from "../client/src/features/twoByTwo/lib/twoByTwoCatalog";
import { listCfopCases } from "../client/src/features/cfop/lib/cfopCatalog";
import {
  caseDiagramSvg,
  cubeStateSvg,
  f2lSvg,
  topViewSvg,
} from "../client/src/features/last-layer/lib/caseDiagram";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "client", "public", "diagrams");

function assertValidState(id: string, state: string, size: 54 | 24) {
  if (typeof state !== "string" || state.length !== size) {
    throw new Error(`${id}: state must be ${size} chars, got ${state?.length}`);
  }
  if (!/^[URFDLB]+$/.test(state)) {
    throw new Error(`${id}: state contains unexpected stickers: ${state}`);
  }
}

function writeLane(
  lane: string,
  rows: ReadonlyArray<{ id: string; family: string; state: string }>,
  render: (row: { id: string; family: string; state: string }) => string,
) {
  const seen = new Set<string>();
  let written = 0;
  for (const row of rows) {
    if (seen.has(row.id)) throw new Error(`duplicate id ${row.id}`);
    seen.add(row.id);
    const svg = render(row);
    if (svg.includes("undefined") || svg.includes("NaN")) {
      throw new Error(`${row.id}: svg contains undefined/NaN`);
    }
    const file = join(OUT, lane, `${encodeURIComponent(row.id)}.svg`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, svg, "utf8");
    written += 1;
  }
  return written;
}

function main() {
  const cfop = listCfopCases({ limit: 10000 }).map((row) => ({
    id: row.id,
    family: row.family,
    state: row.state,
  }));
  const twoByTwo = listTwoByTwoCases({ limit: 10000 }).map((row) => ({
    id: row.id,
    family: row.family,
    state: row.state,
  }));
  const lastLayer = listLastLayerDirectCases({ limit: 10000 }).map((row) => ({
    id: row.id,
    family: row.family,
    state: row.state,
  }));

  for (const row of cfop) assertValidState(row.id, row.state, 54);
  for (const row of twoByTwo) assertValidState(row.id, row.state, 24);
  for (const row of lastLayer) assertValidState(row.id, row.state, 54);

  const cfopCount = writeLane("cfop", cfop, (row) =>
    row.family === "f2l" ? f2lSvg(row.state, row.id) : topViewSvg(row.state, 3),
  );
  // Chỉ case mà tầng dưới đã giải mới vẽ nhìn từ trên. EG1 và EG2 khác nhau ở tầng
  // dưới nên vẽ khối 3D hai góc, không thì EG1 và EG2 cùng tên ra hình giống hệt nhau.
  const twoByTwoCount = writeLane("twoByTwo", twoByTwo, (row) =>
    row.family === "pbl"
      ? cubeStateSvg(row.state, 2, ["UFR", "DBL"])
      : caseDiagramSvg(row.state, { id: row.id, family: row.family }),
  );
  const lastLayerCount = writeLane("lastLayer", lastLayer, (row) =>
    topViewSvg(row.state, 3),
  );

  console.log(
    `generated cfop=${cfopCount} twoByTwo=${twoByTwoCount} lastLayer=${lastLayerCount} total=${
      cfopCount + twoByTwoCount + lastLayerCount
    }`,
  );
  for (const [lane, id] of [
    ["cfop", "F2L-01"],
    ["cfop", "OLL-01"],
    ["twoByTwo", "CLL-AS-1"],
    ["twoByTwo", "EG1-AS-1"],
    ["lastLayer", "ZBLLAS-001"],
  ] as const) {
    const file = join(OUT, lane, `${encodeURIComponent(id)}.svg`);
    const size = statSync(file).size;
    if (size < 100) throw new Error(`${file} suspiciously small (${size} bytes)`);
    console.log(`ok ${lane}/${id}.svg (${size} bytes)`);
  }
}

main();
