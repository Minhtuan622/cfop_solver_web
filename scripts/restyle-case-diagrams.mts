import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PAPER } from "../client/src/features/last-layer/lib/caseDiagram";
import { restyleGrid } from "./restyle-grid.mts";

/**
 * Gives the grid-style lanes (4x4 parity, 5x5 L2E) and the Skewb lane the same
 * light card as the other previews: paper background, soft grey for tiles that
 * do not matter, thin outline on every tile. Safe to run twice.
 */
const OUT = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "client",
  "public",
  "diagrams",
);
function restyleSkewb(svg: string): string {
  return svg.replace(/(<rect x="0" y="0" width="\d+" height="\d+" rx="22" fill=")#2a3048("\/>)/, `$1${PAPER}$2`);
}

for (const [lane, fn] of [
  ["fourByFourParity", restyleGrid],
  ["fiveByFiveL2E", restyleGrid],
  ["skewb", restyleSkewb],
] as const) {
  const dir = join(OUT, lane);
  let count = 0;
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".svg")) continue;
    const file = join(dir, name);
    const before = readFileSync(file, "utf8");
    const after = fn(before);
    if (after !== before) {
      writeFileSync(file, after, "utf8");
      count += 1;
    }
  }
  console.log(`${lane}: restyled ${count}`);
}
