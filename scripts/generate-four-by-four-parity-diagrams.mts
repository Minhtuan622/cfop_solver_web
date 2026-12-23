import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { KPattern } from "cubing/kpuzzle";
import { puzzles } from "cubing/puzzles";
import { CUBE_COLORS } from "../client/src/features/puzzle-3d/lib/cubeColors";
import { PARITY_CATALOG } from "../client/src/features/fourByFourParity/lib/fourByFourParityCatalog";
import { fourByFourParityScrambleOf } from "../client/src/features/fourByFourParity/lib/fourByFourParityAlg";
import { PAPER } from "../client/src/features/last-layer/lib/caseDiagram";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(process.env.DIAGRAM_OUT ?? join(ROOT, "client", "public", "diagrams"), "fourByFourParity");

const S = 30;
const G = 5;
const RX = 5;
const N = 4;

type FaceName = "U" | "B" | "F" | "L" | "R";
type SolvedFace = FaceName | "D";
type Sticker = {
  orbit: string;
  location: number;
  orientation: number;
  x: number;
  y: number;
};
type FaceGrid = string[][];
type Cell = { col: number; row: number; fill: string };

const FACES: FaceName[] = ["U", "B", "F", "L", "R"];

function parseSolvedSvg(svg: string) {
  const faces = new Map<FaceName, Sticker[]>();
  const solved = new Map<string, string>();
  const fillToFace = new Map<string, SolvedFace>();

  for (const group of svg.matchAll(/<g><title>([^<]+)<\/title>([\s\S]*?)<\/g>/g)) {
    const face = group[1] as SolvedFace;
    const stickers: Sticker[] = [];
    for (const match of group[2].matchAll(
      /<polygon id="([A-Z0-9]+)-l(\d+)-o(\d+)" class="sticker" style="fill: ([^"]+)" points="([^"]+)"/g,
    )) {
      const numbers = match[5]!.trim().split(/\s+/).map(Number);
      const x = Math.round(
        ((numbers[0]! + numbers[2]! + numbers[4]! + numbers[6]!) / 4) * 1000,
      ) / 1000;
      const y = Math.round(
        ((numbers[1]! + numbers[3]! + numbers[5]! + numbers[7]!) / 4) * 1000,
      ) / 1000;
      const sticker: Sticker = {
        orbit: match[1]!,
        location: Number(match[2]),
        orientation: Number(match[3]),
        x,
        y,
      };
      stickers.push(sticker);
      solved.set(
        `${sticker.orbit}:${sticker.location}:${sticker.orientation}`,
        match[4]!,
      );
      fillToFace.set(match[4]!, face);
    }
    if (FACES.includes(face as FaceName)) {
      faces.set(face as FaceName, stickers);
    }
  }

  if (faces.size !== FACES.length) {
    throw new Error(`expected ${FACES.length} faces in the solved SVG`);
  }
  return { faces, solved, fillToFace };
}

function faceGrid(
  pattern: KPattern,
  face: FaceName,
  layout: ReturnType<typeof parseSolvedSvg>,
  orbitSizes: Map<string, number>,
): FaceGrid {
  const stickers = layout.faces.get(face);
  if (!stickers) throw new Error(`missing ${face} face`);
  const xs = [...new Set(stickers.map(sticker => sticker.x))].sort(
    (a, b) => a - b,
  );
  const ys = [...new Set(stickers.map(sticker => sticker.y))].sort(
    (a, b) => a - b,
  );
  if (xs.length !== 4 || ys.length !== 4) {
    throw new Error(`${face}: expected a 4×4 sticker grid`);
  }

  const grid: FaceGrid = Array.from({ length: 4 }, () =>
    Array<string>(4).fill(""),
  );
  const seen = new Set<string>();
  for (const sticker of stickers) {
    const key = `${sticker.x},${sticker.y}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const orbit = pattern.patternData[sticker.orbit];
    if (!orbit) throw new Error(`missing orbit ${sticker.orbit}`);
    const orientations = orbitSizes.get(sticker.orbit);
    if (!orientations) throw new Error(`missing orbit size ${sticker.orbit}`);
    const orientation =
      (sticker.orientation - orbit.orientation[sticker.location]! + orientations) %
      orientations;
    const fill = layout.solved.get(
      `${sticker.orbit}:${orbit.pieces[sticker.location]}:${orientation}`,
    );
    const colorFace = fill ? layout.fillToFace.get(fill) : undefined;
    if (!colorFace) {
      throw new Error(
        `${face}: no solved colour for ${sticker.orbit}:${orbit.pieces[sticker.location]}:${orientation}`,
      );
    }
    grid[ys.indexOf(sticker.y)]![xs.indexOf(sticker.x)] = colorFace;
  }

  return grid;
}

function lastLayerView(
  pattern: KPattern,
  layout: ReturnType<typeof parseSolvedSvg>,
  orbitSizes: Map<string, number>,
): Cell[] {
  const grids = new Map<FaceName, FaceGrid>();
  for (const face of FACES) {
    grids.set(face, faceGrid(pattern, face, layout, orbitSizes));
  }
  const U = grids.get("U")!;
  const B = grids.get("B")!;
  const F = grids.get("F")!;
  const L = grids.get("L")!;
  const R = grids.get("R")!;
  const colour = (face: string) => CUBE_COLORS[face] ?? "#888888";
  const cells: Cell[] = [];
  for (let row = 0; row < N; row += 1) {
    for (let col = 0; col < N; col += 1) {
      cells.push({ col: 1 + col, row: 1 + row, fill: colour(U[row]![col]!) });
    }
  }
  for (let index = 0; index < N; index += 1) {
    cells.push({ col: 1 + index, row: 0, fill: colour(B[0]![N - 1 - index]!) });
    cells.push({ col: 1 + index, row: N + 1, fill: colour(F[0]![index]!) });
    cells.push({ col: 0, row: 1 + index, fill: colour(L[0]![index]!) });
    cells.push({ col: N + 1, row: 1 + index, fill: colour(R[0]![N - 1 - index]!) });
  }
  return cells;
}

function renderSvg(cells: Cell[]) {
  const span = (N + 2) * S + (N + 1) * G;
  const pad = 10;
  const size = span + pad * 2;
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><!--restyled--><rect width="${size}" height="${size}" rx="16" fill="${PAPER}"/>`,
  ];
  for (const { col, row, fill } of cells) {
    parts.push(
      `<rect x="${pad + col * (S + G)}" y="${pad + row * (S + G)}" width="${S}" height="${S}" rx="${RX}" fill="${fill}" stroke="#2a251e" stroke-width="1.2"/>`,
    );
  }
  parts.push("</svg>");
  return parts.join("");
}

/** Turns the whole cube back so the centres sit where they started. */
function normaliseOrientation(pattern: KPattern, kpuzzle: Awaited<ReturnType<(typeof puzzles)["4x4x4"]["kpuzzle"]>>): KPattern {
  const solved = kpuzzle.defaultPattern().patternData.CENTERS!.pieces.join(",");
  const turns = ["", "x", "x2", "x'", "y", "y2", "y'", "x y", "x y2", "x y'", "x' y", "x' y2", "x' y'", "x2 y", "x2 y'", "y x", "y x2", "y x'", "y' x", "y' x2", "y' x'", "z", "z'", "z2"];
  for (const turn of turns) {
    const candidate = turn ? pattern.applyAlg(turn) : pattern;
    if (candidate.patternData.CENTERS!.pieces.join(",") === solved) return candidate;
  }
  throw new Error("could not normalise orientation");
}

async function main() {
  const loader = puzzles["4x4x4"];
  const [kpuzzle, solvedSvg] = await Promise.all([loader.kpuzzle(), loader.svg()]);
  const layout = parseSolvedSvg(solvedSvg);
  const orbitSizes = new Map(
    kpuzzle.definition.orbits.map(orbit => [orbit.orbitName, orbit.numOrientations]),
  );
  mkdirSync(OUT, { recursive: true });
  const seen = new Set<string>();
  for (const row of PARITY_CATALOG) {
    if (seen.has(row.id)) throw new Error(`duplicate id ${row.id}`);
    seen.add(row.id);
    const scramble = fourByFourParityScrambleOf(row.algorithm);
    const pattern = normaliseOrientation(
      kpuzzle.defaultPattern().applyAlg(scramble),
      kpuzzle,
    );
    const svg = renderSvg(lastLayerView(pattern, layout, orbitSizes));
    if (svg.includes("undefined")) throw new Error(`${row.id}: svg contains "undefined"`);
    const file = join(OUT, `${encodeURIComponent(row.id)}.svg`);
    writeFileSync(file, svg, "utf8");
    if (statSync(file).size < 100) throw new Error(`${file} suspiciously small`);
  }
  console.log(`generated fourByFourParity=${seen.size} diagrams in ${OUT}`);
}

void main();
