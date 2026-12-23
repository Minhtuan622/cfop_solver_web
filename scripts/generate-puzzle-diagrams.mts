import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { KPattern } from "cubing/kpuzzle";
import { Alg } from "cubing/alg";
import { puzzles } from "cubing/puzzles";
import { PAPER } from "../client/src/features/last-layer/lib/caseDiagram";
import { PYRAMINX_CATALOG } from "../client/src/features/pyraminx/lib/pyraminxCatalog";
import { invertPyraminxAlgorithm } from "../client/src/features/pyraminx/lib/pyraminxAlg";
import { SQ1_CATALOG } from "../client/src/features/squareOne/lib/squareOneCatalog";
import { invertSquareOneAlgorithm } from "../client/src/features/squareOne/lib/squareOneAlg";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = process.env.DIAGRAM_OUT ?? join(ROOT, "client", "public", "diagrams");

const STICKER = /<(?:use|rect|polygon|path)\b[^>]*\bid="([A-Z0-9]+)-l(\d+)-o(\d+)"[^>]*>/g;

function fillOf(tag: string): string | null {
  return (
    /style="[^"]*\bfill:\s*([^;"]+)/.exec(tag)?.[1]?.trim() ??
    /\sfill="([^"]+)"/.exec(tag)?.[1] ??
    null
  );
}

function withFill(tag: string, fill: string): string {
  if (/style="[^"]*\bfill:/.test(tag)) {
    return tag.replace(/(style="[^"]*\bfill:\s*)[^;"]+/, `$1${fill}`);
  }
  return tag.replace(/(\sfill=")[^"]+/, `$1${fill}`);
}

type Recolor = (pattern: KPattern) => string;

async function makeRecolor(name: "pyraminx" | "square1"): Promise<{
  kpuzzle: Awaited<ReturnType<(typeof puzzles)["pyraminx"]["kpuzzle"]>>;
  recolor: Recolor;
}> {
  const entry = puzzles[name];
  const kpuzzle = await entry.kpuzzle();
  const svg = await entry.svg();
  const sizes = new Map(
    kpuzzle.definition.orbits.map(orbit => [orbit.orbitName, orbit.numOrientations]),
  );
  const solved = new Map<string, string>();
  for (const match of svg.matchAll(STICKER)) {
    const fill = fillOf(match[0]);
    if (fill) solved.set(`${match[1]}:${match[2]}:${match[3]}`, fill);
  }
  const recolor: Recolor = pattern =>
    svg.replace(STICKER, (tag, orbit: string, loc: string, ori: string) => {
      const data = pattern.patternData[orbit];
      const size = sizes.get(orbit);
      if (!data || !size) return tag;
      const piece = data.pieces[Number(loc)]!;
      const orientation = (Number(ori) - data.orientation[Number(loc)]! + size) % size;
      const fill = solved.get(`${orbit}:${piece}:${orientation}`);
      if (!fill) throw new Error(`no colour for ${orbit}:${piece}:${orientation}`);
      return withFill(tag, fill);
    });
  return { kpuzzle, recolor };
}

function stripComments(text: string): string {
  // Lặp tới khi hết, vì bỏ một chú thích có thể ghép phần còn lại thành chú thích mới.
  let previous: string;
  do {
    previous = text;
    text = text.replace(/<!--[\s\S]*?-->/g, "");
  } while (text !== previous);
  return text;
}

function frame(svg: string, strokeWidth?: string): string {
  const body = stripComments(
    svg.replace(/<\?xml[^>]*>\s*/, "").replace(/<!DOCTYPE[^>]*>\s*/, ""),
  );
  const open = /<svg\b[^>]*>/.exec(body)![0];
  const viewBox = /viewBox="([^"]+)"/.exec(open)![1]!.split(/\s+/).map(Number);
  const [x, y, w, h] = viewBox as [number, number, number, number];
  const pad = Math.max(w, h) * 0.06;
  const inner = body.slice(open.length, body.lastIndexOf("</svg>"));
  const style = strokeWidth
    ? `<style>[id*="-l"]{stroke:#2a251e;stroke-width:${strokeWidth};stroke-linejoin:round}</style>`
    : "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${x - pad} ${y - pad} ${w + pad * 2} ${h + pad * 2}">` +
    `<rect x="${x - pad}" y="${y - pad}" width="${w + pad * 2}" height="${h + pad * 2}" rx="${pad * 1.6}" fill="${PAPER}"/>${style}${inner}</svg>`
  );
}

/**
 * Thu gọn SVG sinh từ template cubing.js: bỏ title/desc của Sketch và khoảng trắng giữa thẻ,
 * đổi style="fill: X" thành thuộc tính fill, làm tròn toạ độ tới 2 chữ số và bỏ id khi không có
 * CSS hay <use> nào dựa vào id. Hình vẽ ra giữ nguyên, chỉ nhẹ đi (Square-1 nặng 36 KB mỗi file).
 */
function compactSvg(svg: string): string {
  const keepIds = svg.includes("<style>") || svg.includes('href="#');
  let out = svg
    .replace(/<title>[\s\S]*?<\/title>/g, "")
    .replace(/<desc>[\s\S]*?<\/desc>/g, "")
    .replace(/>\s+</g, "><")
    .replace(/\sstyle="\s*fill:\s*([^;"]+?)\s*;?\s*"/g, ' fill="$1"')
    .replace(/<(rect|polygon|path|line|use)\b([^>]*?)\s*><\/\1>/g, "<$1$2/>")
    .replace(/-?\d+\.\d+(?:e[-+]?\d+)?|-?\d+e[-+]?\d+/gi, value => {
      const rounded = Math.round(Number(value) * 100) / 100;
      return String(Object.is(rounded, -0) ? 0 : rounded);
    });
  if (!keepIds) out = out.replace(/\sid="[^"]*"/g, "");
  return out;
}

function write(lane: string, id: string, svg: string) {
  svg = compactSvg(svg);
  if (svg.includes("undefined") || svg.includes("NaN")) throw new Error(`${id}: bad svg`);
  const file = join(OUT, lane, `${encodeURIComponent(id)}.svg`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, svg, "utf8");
}

async function main() {
  const pyraminx = await makeRecolor("pyraminx");
  for (const row of PYRAMINX_CATALOG) {
    const pattern = pyraminx.kpuzzle
      .defaultPattern()
      .applyAlg(new Alg(invertPyraminxAlgorithm(row.algorithm)));
    write("pyraminx", row.id, frame(pyraminx.recolor(pattern)));
  }
  const square1 = await makeRecolor("square1");
  for (const row of SQ1_CATALOG) {
    const pattern = square1.kpuzzle
      .defaultPattern()
      .applyAlg(new Alg(invertSquareOneAlgorithm(row.algorithm)));
    write("squareOne", row.id, frame(square1.recolor(pattern)));
  }
  console.log(`pyraminx=${PYRAMINX_CATALOG.length} squareOne=${SQ1_CATALOG.length}`);
}

void main();
