import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MUTED, PAPER } from "../client/src/features/last-layer/lib/caseDiagram";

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
const MARK = "<!--restyled-->";
const OLD_DIM = "#2a3048";

function restyleGrid(svg: string): string {
  if (svg.includes(MARK)) return svg;
  const open = /<svg\b[^>]*viewBox="([^"]+)"[^>]*>/.exec(svg);
  if (!open) throw new Error("no viewBox");
  const [x, y, w, h] = open[1]!.split(/\s+/).map(Number) as [number, number, number, number];
  const pad = Math.max(w, h) * 0.05;
  const body = svg
    .slice(open[0].length, svg.lastIndexOf("</svg>"))
    .replaceAll(OLD_DIM, MUTED)
    .replace(/<rect /g, '<rect stroke="#2a251e" stroke-width="1.2" ');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x - pad} ${y - pad} ${w + pad * 2} ${h + pad * 2}">${MARK}` +
    `<rect x="${x - pad}" y="${y - pad}" width="${w + pad * 2}" height="${h + pad * 2}" rx="${pad * 2}" fill="${PAPER}"/>${body}</svg>`
  );
}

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
