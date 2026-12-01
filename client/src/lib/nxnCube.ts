/**
 * Khối N×N×N (N = 2, 3, 4...) dưới dạng trạng thái nhãn dán, dùng cho Rubik ảo.
 *
 * Trạng thái là chuỗi 6·N·N ký tự theo thứ tự mặt U R F D L B, mỗi mặt N hàng × N cột từ trên xuống
 * và từ trái sang phải khi nhìn vào mặt đó (cùng bố cục với `fastCube` của 3×3). Bảng hoán vị của từng
 * nước đi không chép sẵn mà tính từ hình học: xoay vị trí và hướng của mọi nhãn dán thuộc các lớp bị xoay.
 * Với N = 3 kết quả khớp từng phần tử với `fastCube` (xem nxnCube.test.ts).
 */

export const NXN_FACES = ["U", "R", "F", "D", "L", "B"] as const;
export type NxnFace = (typeof NXN_FACES)[number];

type Vec = readonly [number, number, number];

const FACE_NORMAL: Record<NxnFace, Vec> = {
  U: [0, 1, 0],
  R: [1, 0, 0],
  F: [0, 0, 1],
  D: [0, -1, 0],
  L: [-1, 0, 0],
  B: [0, 0, -1],
};

type Sticker = { face: NxnFace; position: Vec; normal: Vec };

const stickerCache = new Map<number, Sticker[]>();

/** Vị trí của nhãn dán (toạ độ nhân đôi để N chẵn cũng là số nguyên) theo mặt, hàng, cột. */
function stickerPosition(face: NxnFace, row: number, col: number, n: number): Vec {
  // Toạ độ nhân đôi của hàng/cột: -(n-1), -(n-3), ..., n-1.
  const along = (index: number) => 2 * index - (n - 1);
  const reverse = (index: number) => (n - 1) - 2 * index;
  const edge = n - 1;
  switch (face) {
    case "U":
      return [along(col), edge, along(row)];
    case "D":
      return [along(col), -edge, reverse(row)];
    case "F":
      return [along(col), reverse(row), edge];
    case "B":
      return [reverse(col), reverse(row), -edge];
    case "R":
      return [edge, reverse(row), reverse(col)];
    default:
      return [-edge, reverse(row), along(col)];
  }
}

function stickersOf(n: number): Sticker[] {
  let cached = stickerCache.get(n);
  if (!cached) {
    cached = [];
    for (const face of NXN_FACES)
      for (let row = 0; row < n; row += 1)
        for (let col = 0; col < n; col += 1)
          cached.push({ face, position: stickerPosition(face, row, col, n), normal: FACE_NORMAL[face] });
    stickerCache.set(n, cached);
  }
  return cached;
}

/** Vị trí (toạ độ nhân đôi) và mặt của nhãn dán thứ `index` trong chuỗi trạng thái. */
export function nxnStickerAt(n: number, index: number): { position: Vec; face: NxnFace } {
  const sticker = stickersOf(n)[index]!;
  return { position: sticker.position, face: sticker.face };
}

const key = (position: Vec, normal: Vec) => `${position.join(",")}|${normal.join(",")}`;

export type NxnAxis = "x" | "y" | "z";
const AXIS_INDEX: Record<NxnAxis, 0 | 1 | 2> = { x: 0, y: 1, z: 2 };

/** Xoay vectơ một góc `quarters` × 90° quanh trục (quy tắc bàn tay phải). */
function rotate(vector: Vec, axis: NxnAxis, quarters: number): Vec {
  const turns = ((quarters % 4) + 4) % 4;
  let [x, y, z] = vector;
  for (let i = 0; i < turns; i += 1) {
    if (axis === "x") [y, z] = [-z, y];
    else if (axis === "y") [x, z] = [z, -x];
    else [x, y] = [-y, x];
  }
  return [x, y, z];
}

export type NxnMove = {
  axis: NxnAxis;
  /** Chỉ số lớp được xoay, 0 là lớp ở phía âm của trục, n-1 là lớp ở phía dương. */
  layers: number[];
  /** Số phần tư vòng quay quanh trục theo quy tắc bàn tay phải (âm là ngược lại). */
  quarters: number;
};

// Mặt xoay thuận chiều kim đồng hồ khi nhìn từ ngoài vào: quay -90° quanh trục nếu mặt ở phía dương.
const FACE_AXIS: Record<NxnFace, { axis: NxnAxis; side: 1 | -1 }> = {
  U: { axis: "y", side: 1 },
  D: { axis: "y", side: -1 },
  R: { axis: "x", side: 1 },
  L: { axis: "x", side: -1 },
  F: { axis: "z", side: 1 },
  B: { axis: "z", side: -1 },
};

/**
 * Đọc một nước đi theo ký hiệu WCA/cubing: mặt (`R`), nước rộng (`Rw` hoặc `r`, `3Rw`), lớp trong (`2R`, `3R`),
 * slice (`M`, `E`, `S` chỉ cho N lẻ) và xoay cả khối (`x`, `y`, `z`). Hậu tố `'` ngược chiều, `2` nửa vòng.
 * Trả về null nếu không hợp lệ với khối N lớp này.
 */
export function parseNxnMove(n: number, token: string): NxnMove | null {
  const match = /^(\d+)?([URFDLBurfdlbMESxyz])(w)?(2'?|'|2)?$/.exec(token.trim());
  if (!match) return null;
  const [, depthText, letter, wide, suffix] = match as unknown as [string, string | undefined, string, string | undefined, string | undefined];
  const quartersFor = (clockwise: 1 | -1) => {
    // Quy ước hậu tố: "" một phần tư thuận, "'" ngược, "2" / "2'" nửa vòng.
    const base = suffix?.startsWith("2") ? 2 : suffix === "'" ? -1 : 1;
    return base * clockwise;
  };
  const depth = depthText ? Number(depthText) : undefined;
  if (depth !== undefined && (depth < 1 || depth > n)) return null;

  // Rotation của cả khối.
  if (letter === "x" || letter === "y" || letter === "z") {
    if (depth !== undefined || wide) return null;
    const { axis, side } = FACE_AXIS[letter === "x" ? "R" : letter === "y" ? "U" : "F"];
    return { axis, layers: Array.from({ length: n }, (_, i) => i), quarters: -side * quartersFor(1) };
  }

  // Slice giữa của khối lẻ: M theo L, E theo D, S theo F.
  if (letter === "M" || letter === "E" || letter === "S") {
    if (depth !== undefined || wide || n % 2 === 0 || n < 3) return null;
    const follow = letter === "M" ? "L" : letter === "E" ? "D" : "F";
    const { axis, side } = FACE_AXIS[follow];
    return { axis, layers: [(n - 1) / 2], quarters: -side * quartersFor(1) };
  }

  const lower = letter === letter.toLowerCase();
  const face = letter.toUpperCase() as NxnFace;
  const { axis, side } = FACE_AXIS[face];
  // Số lớp tính từ mặt đó: chữ thường hoặc có `w` là nhiều lớp (mặc định 2), chữ hoa là một lớp.
  const wideLayers = lower || wide ? (depth ?? 2) : 0;
  let fromFace: number[];
  if (wideLayers) {
    if (wideLayers >= n) return null;
    fromFace = Array.from({ length: wideLayers }, (_, i) => i);
  } else if (depth !== undefined) {
    fromFace = [depth - 1];
  } else fromFace = [0];
  const layers = fromFace.map(offset => (side === 1 ? n - 1 - offset : offset));
  return { axis, layers, quarters: -side * quartersFor(1) };
}

const permCache = new Map<string, number[] | null>();

/** Bảng hoán vị: `out[perm[i]] = state[i]`. Null nếu nước đi không hợp lệ. */
export function nxnMovePerm(n: number, token: string): number[] | null {
  const cacheKey = `${n}:${token}`;
  if (permCache.has(cacheKey)) return permCache.get(cacheKey)!;
  const move = parseNxnMove(n, token);
  let perm: number[] | null = null;
  if (move) {
    const stickers = stickersOf(n);
    const indexOf = new Map(stickers.map((sticker, index) => [key(sticker.position, sticker.normal), index]));
    const axisIndex = AXIS_INDEX[move.axis];
    const layerCoordinates = new Set(move.layers.map(layer => 2 * layer - (n - 1)));
    perm = stickers.map((sticker, index) => {
      if (!layerCoordinates.has(sticker.position[axisIndex])) return index;
      const position = rotate(sticker.position, move.axis, move.quarters);
      const normal = rotate(sticker.normal, move.axis, move.quarters);
      return indexOf.get(key(position, normal))!;
    });
  }
  permCache.set(cacheKey, perm);
  return perm;
}

export function nxnSolvedState(n: number): string {
  return NXN_FACES.map(face => face.repeat(n * n)).join("");
}

/** Tách chuỗi nước đi, bỏ dấu ngoặc và dấu phẩy. */
export function parseNxnMoves(text: string): string[] {
  return text.replace(/[(),]/g, " ").split(/\s+/).filter(Boolean);
}

export function applyNxnMoves(n: number, initialState: string, text: string): string {
  let state = initialState;
  for (const token of parseNxnMoves(text)) {
    const perm = nxnMovePerm(n, token);
    if (!perm) throw new Error(`Unsupported move for ${n}x${n}: ${token}`);
    const out = new Array<string>(state.length);
    for (let source = 0; source < state.length; source += 1) out[perm[source]!] = state[source]!;
    state = out.join("");
  }
  return state;
}

export function nxnStateFromScramble(n: number, scramble: string): string {
  return applyNxnMoves(n, nxnSolvedState(n), scramble);
}

/** Đã giải khi mỗi mặt một màu (bất kể hướng cả khối). */
export function isNxnSolved(n: number, state: string): boolean {
  if (state.length !== 6 * n * n) return false;
  for (let face = 0; face < 6; face += 1) {
    const first = state[face * n * n];
    for (let i = 1; i < n * n; i += 1) if (state[face * n * n + i] !== first) return false;
  }
  return true;
}
