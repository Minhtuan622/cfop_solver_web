import { CUBE_COLORS } from "@/features/puzzle-3d/lib/cubeColors";

/**
 * Sticker order of every cube state string: U R F D L B, each face read like a
 * book (row by row) while looking straight at it from outside the cube.
 */
export type FaceLetter = "U" | "R" | "F" | "D" | "L" | "B";

export const PAPER = "#f4efe4";
export const MUTED = "#d3cab8";
const OUTLINE = "#2a251e";
const ARROW = "#1d1812";
const FALLBACK = "#888888";

type Vec = readonly [number, number, number];

const FACE_ORDER: readonly FaceLetter[] = ["U", "R", "F", "D", "L", "B"];

export type Sticker = {
  index: number;
  face: FaceLetter;
  normal: Vec;
  /** corners of the sticker in cube space (unit cube is [-n/2, n/2]) */
  corners: readonly [Vec, Vec, Vec, Vec];
};

/** Cube-space centre of sticker (r, c) of a face, x right, y up, z towards F. */
function stickerCentre(face: FaceLetter, r: number, c: number, n: number): Vec {
  const h = n / 2;
  const x = c + 0.5 - h;
  const y = h - r - 0.5;
  switch (face) {
    case "U":
      return [x, h, r + 0.5 - h];
    case "R":
      return [h, y, h - c - 0.5];
    case "F":
      return [x, y, h];
    case "D":
      return [x, -h, h - r - 0.5];
    case "L":
      return [-h, y, c + 0.5 - h];
    case "B":
      return [h - c - 0.5, y, -h];
  }
}

const NORMALS: Record<FaceLetter, Vec> = {
  U: [0, 1, 0],
  R: [1, 0, 0],
  F: [0, 0, 1],
  D: [0, -1, 0],
  L: [-1, 0, 0],
  B: [0, 0, -1],
};

export function cubeStickers(n: number): Sticker[] {
  const stickers: Sticker[] = [];
  const per = n * n;
  FACE_ORDER.forEach((face, faceIndex) => {
    const normal = NORMALS[face];
    const tangents: Vec[] = [0, 1, 2]
      .filter(axis => normal[axis] === 0)
      .map(axis => [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0] as Vec);
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        const centre = stickerCentre(face, r, c, n);
        const inset = 0.46;
        const [a, b] = tangents as [Vec, Vec];
        const pt = (sa: number, sb: number): Vec => [
          centre[0] + a[0] * sa * inset + b[0] * sb * inset,
          centre[1] + a[1] * sa * inset + b[1] * sb * inset,
          centre[2] + a[2] * sa * inset + b[2] * sb * inset,
        ];
        stickers.push({
          index: faceIndex * per + r * n + c,
          face,
          normal,
          corners: [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)],
        });
      }
    }
  });
  return stickers;
}

export type CubeView =
  | "UFR"
  | "UFL"
  | "UBR"
  | "UBL"
  | "DBL"
  | "DBR"
  | "DFL"
  | "DFR";

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a: Vec): Vec => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
};

function viewVector(view: CubeView): Vec {
  const y = view[0] === "U" ? 1 : -1;
  const sides = view.slice(1);
  const x = sides.includes("R") ? 1 : -1;
  const z = sides.includes("F") ? 1 : -1;
  return [x, y, z];
}

export type ProjectedSticker = { index: number; points: string; face: FaceLetter };

/** Orthographic projection of the three faces that look at the camera. */
export function projectCube(
  view: CubeView,
  n: number,
  scale: number
): { stickers: ProjectedSticker[]; width: number; height: number } {
  const eye = viewVector(view);
  const forward = norm([-eye[0], -eye[1], -eye[2]]);
  const upHint: Vec = eye[1] > 0 ? [0, 1, 0] : [0, -1, 0];
  const right = norm(cross(forward, upHint));
  const up = cross(right, forward);
  const visible = cubeStickers(n).filter(s => dot(s.normal, eye) > 0);
  const projected = visible.map(s => ({
    s,
    pts: s.corners.map(
      p => [dot(p, right) * scale, -dot(p, up) * scale] as [number, number]
    ),
  }));
  const all = projected.flatMap(p => p.pts);
  const minX = Math.min(...all.map(p => p[0]));
  const maxX = Math.max(...all.map(p => p[0]));
  const minY = Math.min(...all.map(p => p[1]));
  const maxY = Math.max(...all.map(p => p[1]));
  const pad = scale * 0.5;
  return {
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2,
    stickers: projected.map(({ s, pts }) => ({
      index: s.index,
      face: s.face,
      points: pts
        .map(p => `${(p[0] - minX + pad).toFixed(1)},${(p[1] - minY + pad).toFixed(1)}`)
        .join(" "),
    })),
  };
}

export type PaintOptions = {
  /** stickers that already sit on their solved face are painted grey */
  muteSolved?: boolean;
  /** stickers to paint grey regardless */
  mute?: (index: number, letter: string) => boolean;
};

const solvedState = (n: number) =>
  FACE_ORDER.map(face => face.repeat(n * n)).join("");

function paint(state: string, n: number, options: PaintOptions) {
  const solved = solvedState(n);
  return (index: number): string => {
    const letter = state[index] ?? "";
    if (options.mute?.(index, letter)) return MUTED;
    if (options.muteSolved && letter === solved[index]) return MUTED;
    return CUBE_COLORS[letter] ?? FALLBACK;
  };
}

const svgOpen = (w: number, h: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(0)} ${h.toFixed(0)}"><rect width="${w.toFixed(0)}" height="${h.toFixed(0)}" rx="16" fill="${PAPER}"/>`;

const sticker = (points: string, fill: string) =>
  `<polygon points="${points}" fill="${fill}" stroke="${OUTLINE}" stroke-width="1.4" stroke-linejoin="round"/>`;

/** One or more cube corners drawn side by side (a "3D" preview). */
export function cubeViewsSvg(
  state: string,
  n: number,
  views: readonly CubeView[],
  options: PaintOptions = {}
): string {
  const scale = n === 3 ? 44 : 58;
  const color = paint(state, n, options);
  const gap = scale * 0.2;
  const parts = views.map(view => projectCube(view, n, scale));
  const height = Math.max(...parts.map(p => p.height));
  const width = parts.reduce((sum, p) => sum + p.width, 0) + gap * (parts.length - 1);
  let x = 0;
  let body = "";
  for (const part of parts) {
    const dy = (height - part.height) / 2;
    body += `<g transform="translate(${x.toFixed(1)} ${dy.toFixed(1)})">`;
    for (const s of part.stickers) body += sticker(s.points, color(s.index));
    body += "</g>";
    x += part.width + gap;
  }
  return `${svgOpen(width, height)}${body}</svg>`;
}

/* ---------- top view (last layer) ---------- */

export type TopCell = { col: number; row: number; w: number; h: number; index: number };

/**
 * Flat top view: the U face plus the top row of every side face as a thin
 * strip, laid out exactly like looking down on the cube (F at the bottom).
 */
export function topViewCells(n: number): TopCell[] {
  const per = n * n;
  const strip = 0.32;
  const cells: TopCell[] = [];
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      cells.push({ col: c + strip, row: r + strip, w: 1, h: 1, index: r * n + c });
    }
  }
  for (let i = 0; i < n; i += 1) {
    cells.push({ col: i + strip, row: 0, w: 1, h: strip, index: 5 * per + (n - 1 - i) });
    cells.push({ col: i + strip, row: n + strip, w: 1, h: strip, index: 2 * per + i });
    cells.push({ col: 0, row: i + strip, w: strip, h: 1, index: 4 * per + i });
    cells.push({ col: n + strip, row: i + strip, w: strip, h: 1, index: per + (n - 1 - i) });
  }
  return cells;
}

/** Where a top-layer piece sits, as a point in the top view (cell units). */
type Slot = { id: string; x: number; y: number; stickers: number[] };

function topSlots(n: number): { edges: Slot[]; corners: Slot[] } {
  const per = n * n;
  const o = 0.32;
  const mid = (n - 1) / 2;
  const top = (r: number, c: number) => r * n + c;
  const back = (c: number) => 5 * per + (n - 1 - c);
  const front = (c: number) => 2 * per + c;
  const left = (r: number) => 4 * per + r;
  const right = (r: number) => per + (n - 1 - r);
  const pos = (v: number) => v + 0.5 + o;
  const edges: Slot[] =
    n === 3
      ? [
          { id: "B", x: pos(mid), y: pos(0), stickers: [top(0, 1), back(1)] },
          { id: "F", x: pos(mid), y: pos(n - 1), stickers: [top(2, 1), front(1)] },
          { id: "L", x: pos(0), y: pos(mid), stickers: [top(1, 0), left(1)] },
          { id: "R", x: pos(n - 1), y: pos(mid), stickers: [top(1, 2), right(1)] },
        ]
      : [];
  const last = n - 1;
  const corners: Slot[] = [
    { id: "BL", x: pos(0), y: pos(0), stickers: [top(0, 0), back(0), left(0)] },
    { id: "BR", x: pos(last), y: pos(0), stickers: [top(0, last), back(last), right(0)] },
    { id: "FL", x: pos(0), y: pos(last), stickers: [top(last, 0), front(0), left(last)] },
    { id: "FR", x: pos(last), y: pos(last), stickers: [top(last, last), front(last), right(last)] },
  ];
  return { edges, corners };
}

/** Face letters (excluding U) a slot's side stickers must end up next to. */
function sideLetters(slot: Slot, state: string): string {
  return slot.stickers
    .slice(1)
    .map(i => state[i])
    .sort()
    .join("");
}

const slotFaces = (id: string) => id.split("").sort().join("");

export type PieceMove = { from: Slot; to: Slot };

/**
 * Pure last-layer permutation cases (U face already solved) get arrows from
 * where a piece is to where it belongs. Returns null if the case is not a
 * plain permutation or nothing moves.
 */
export function permutationMoves(state: string, n: number): PieceMove[] | null {
  if (n !== 3) return null;
  const per = n * n;
  if (!state.slice(0, per).split("").every(ch => ch === "U")) return null;
  const { edges, corners } = topSlots(n);
  const moves: PieceMove[] = [];
  for (const group of [edges, corners]) {
    for (const slot of group) {
      const letters = sideLetters(slot, state);
      const target = group.find(candidate => slotFaces(candidate.id) === letters);
      if (!target) return null;
      if (target.id !== slot.id) moves.push({ from: slot, to: target });
    }
  }
  return moves.length > 0 ? moves : null;
}

export function topViewSvg(
  state: string,
  n: number,
  options: { arrows?: boolean } = {}
): string {
  const cell = 38;
  const strip = 0.32;
  const span = n + strip * 2;
  const pad = 14;
  const size = span * cell + pad * 2;
  const cells = topViewCells(n);
  let body = "";
  for (const c of cells) {
    const fill = CUBE_COLORS[state[c.index] ?? ""] ?? FALLBACK;
    const x = pad + c.col * cell;
    const y = pad + c.row * cell;
    body += `<rect x="${(x + 1.2).toFixed(1)}" y="${(y + 1.2).toFixed(1)}" width="${(c.w * cell - 2.4).toFixed(1)}" height="${(c.h * cell - 2.4).toFixed(1)}" rx="5" fill="${fill}" stroke="${OUTLINE}" stroke-width="1.2"/>`;
  }
  const moves = options.arrows === false ? null : permutationMoves(state, n);
  if (moves) {
    const px = (v: number) => pad + v * cell;
    const key = (m: PieceMove) => `${m.from.id}>${m.to.id}`;
    const ids = new Set(moves.map(key));
    for (const m of moves) {
      const reverse = `${m.to.id}>${m.from.id}`;
      const swap = ids.has(reverse);
      if (swap && m.from.id > m.to.id) continue;
      const dx = m.to.x - m.from.x;
      const dy = m.to.y - m.from.y;
      const len = Math.hypot(dx, dy);
      const trim = 0.28 / len;
      const sx = m.from.x + dx * trim;
      const sy = m.from.y + dy * trim;
      const ex = m.to.x - dx * trim;
      const ey = m.to.y - dy * trim;
      const bend = 0.16 * len * (swap ? 1 : 1);
      const cx = (sx + ex) / 2 + (-dy / len) * bend;
      const cy = (sy + ey) / 2 + (dx / len) * bend;
      body += `<path d="M${px(sx).toFixed(1)} ${px(sy).toFixed(1)} Q${px(cx).toFixed(1)} ${px(cy).toFixed(1)} ${px(ex).toFixed(1)} ${px(ey).toFixed(1)}" fill="none" stroke="${ARROW}" stroke-width="3" stroke-linecap="round" marker-end="url(#ah)"${swap ? ' marker-start="url(#ah)"' : ""} opacity="0.9"/>`;
    }
  }
  const defs = `<defs><marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${ARROW}"/></marker></defs>`;
  return `${svgOpen(size, size)}${defs}${body}</svg>`;
}

/* ---------- F2L ---------- */

const F2L_VIEW: Record<string, CubeView> = {
  FR: "UFR",
  FL: "UFL",
  BR: "UBR",
  BL: "UBL",
};

export function f2lSlotOf(id: string): keyof typeof F2L_VIEW {
  const suffix = id.match(/-(FL|BR|BL)$/)?.[1];
  return (suffix ?? "FR") as keyof typeof F2L_VIEW;
}

/**
 * Sticker nào của một case F2L được tô màu: tâm, cặp góc-cạnh cần ghép, cross và
 * ba cặp đã xong. Mảnh tầng cuối để xám, vì màu của chúng không liên quan tới case.
 * Đọc theo màu tâm nên công thức có nước rộng (tâm bị xoay) vẫn đúng.
 */
export function f2lShownStickers(state: string, id: string): Set<number> {
  const centre = (face: FaceLetter) => state[FACE_ORDER.indexOf(face) * 9 + 4]!;
  const [front, side] = f2lSlotOf(id).split("") as [FaceLetter, FaceLetter];
  const slot = [centre(front), centre(side)];
  const pair = [slot, [...slot, centre("D")]].map(colors => colors.sort().join(""));
  const pieces = new Map<string, Sticker[]>();
  for (const item of cubeStickers(3)) {
    const [a, b, c, d] = item.corners;
    const key = [0, 1, 2]
      .map(axis => Math.round((a[axis]! + b[axis]! + c[axis]! + d[axis]!) / 4 - item.normal[axis]! * 0.5))
      .join(",");
    pieces.set(key, [...(pieces.get(key) ?? []), item]);
  }
  const shown = new Set<number>();
  pieces.forEach(stickers => {
    const colors = stickers.map(item => state[item.index]!);
    const solved =
      !colors.includes(centre("U")) && stickers.every(item => state[item.index] === centre(item.face));
    if (stickers.length === 1 || solved || pair.includes([...colors].sort().join("")))
      stickers.forEach(item => shown.add(item.index));
  });
  return shown;
}

export function f2lSvg(state: string, id: string): string {
  const shown = f2lShownStickers(state, id);
  return cubeViewsSvg(state, 3, [F2L_VIEW[f2lSlotOf(id)] ?? "UFR"], {
    mute: index => !shown.has(index),
  });
}

export function cubeStateSvg(state: string, n: number, views: readonly CubeView[]) {
  // on a 2x2 almost everything is already solved, greying it would leave nothing to read
  return cubeViewsSvg(state, n, views, { muteSolved: n === 3 });
}

/** True when everything below the top layer is already solved. */
export function isTopLayerCase(state: string, n: number): boolean {
  const per = n * n;
  const solved = solvedState(n);
  for (let face = 0; face < 6; face += 1) {
    for (let i = 0; i < per; i += 1) {
      const index = face * per + i;
      const isTopSticker = face === 0 || (face !== 3 && i < n);
      if (!isTopSticker && state[index] !== solved[index]) return false;
    }
  }
  return true;
}

const TOP_VIEW_FAMILIES = new Set(["oll", "pll", "coll", "ollcp", "oh-oll", "oh-pll", "zbll", "1lll"]);

/** Picks the clearest picture for a case from its sticker state alone. */
export function caseDiagramSvg(
  state: string,
  options: { id?: string; family?: string } = {}
): string {
  const n = state.length === 24 ? 2 : 3;
  if (options.family === "f2l" && n === 3) return f2lSvg(state, options.id ?? "");
  // Bộ tầng cuối luôn nhìn từ trên, kể cả khi công thức làm lệch hai tầng dưới.
  if (TOP_VIEW_FAMILIES.has(options.family ?? "") && n === 3) return topViewSvg(state, 3);
  // PBL khác nhau ở tầng dưới, BLD cần thấy góc sau: hai góc nhìn.
  if (options.family === "pbl" || options.family === "bld") return cubeStateSvg(state, n, ["UFR", "DBL"]);
  if (isTopLayerCase(state, n)) return topViewSvg(state, n);
  return cubeStateSvg(state, n, ["UFR", "DBL"]);
}
