import { applyFastMoves } from "@/lib/fastCube";

/**
 * Chấm bài ghi nhớ BLD bằng cách mô phỏng hoán vị mảnh.
 *
 * Mỗi chữ trong memo = "đổi chỗ mảnh ở buffer với mảnh ở ô được chữ đó chỉ tới",
 * căn theo từng sticker (nên lật/xoay góc được tính đúng). Memo đúng khi sau tất cả
 * các lần đổi, mọi mảnh về đúng chỗ và những mảnh còn lệch hướng tại chỗ chính là
 * những mảnh đã lệch hướng tại chỗ từ đầu (phần đó do thuật toán lật/xoay lo).
 * Cách này chấp nhận mọi cách phá chu trình hợp lệ và không cần xử lý riêng parity.
 */

export type BldPieceKind = "edge" | "corner";

/** 24 ô theo thứ tự Speffz A..X. Tên ô = mặt chứa sticker rồi các mặt kề. */
export const SPEFFZ_EDGE_CELLS = [
  "UB", "UR", "UF", "UL", "LU", "LF", "LD", "LB", "FU", "FR", "FD", "FL",
  "RU", "RB", "RD", "RF", "BU", "BL", "BD", "BR", "DF", "DR", "DB", "DL",
] as const;
export const SPEFFZ_CORNER_CELLS = [
  "UBL", "UBR", "UFR", "UFL", "LUB", "LUF", "LDF", "LDB", "FUL", "FUR", "FDR", "FDL",
  "RUF", "RUB", "RDB", "RDF", "BUR", "BUL", "BDL", "BDR", "DFL", "DFR", "DBR", "DBL",
] as const;
export const CELL_COUNT = 24;
export const SPEFFZ_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWX";

const FACE_ORDER = ["U", "R", "F", "D", "L", "B"] as const;
type Face = (typeof FACE_ORDER)[number];
const FACE_NORMAL: Record<Face, [number, number, number]> = {
  U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1],
};

function faceOfNormal(normal: [number, number, number]): Face {
  return FACE_ORDER.find(face => FACE_NORMAL[face].every((value, index) => value === normal[index]))!;
}

/** Toạ độ ô (x phải, y lên, z trước) của facelet `index` trong chuỗi 54 ký tự U R F D L B. */
function facelet(face: Face, index: number): [number, number, number] {
  const row = Math.floor(index / 3);
  const col = index % 3;
  switch (face) {
    case "U": return [col - 1, 1, row - 1];
    case "R": return [1, 1 - row, 1 - col];
    case "F": return [col - 1, 1 - row, 1];
    case "D": return [col - 1, -1, 1 - row];
    case "L": return [-1, 1 - row, col - 1];
    case "B": return [1 - col, 1 - row, -1];
  }
}

/** Các mặt mà một khối (cubie) chạm tới. */
function cubieFaces(cubie: [number, number, number]): Face[] {
  const faces: Face[] = [];
  const names: [Face, Face][] = [["R", "L"], ["U", "D"], ["F", "B"]];
  cubie.forEach((value, axis) => { if (value) faces.push(value > 0 ? names[axis][0] : names[axis][1]); });
  return faces;
}

const FACELETS = FACE_ORDER.flatMap(face => Array.from({ length: 9 }, (_, index) => ({ face, index, cubie: facelet(face, index), offset: FACE_ORDER.indexOf(face) * 9 + index })));

type Cell = { facelet: number; face: Face; cubie: [number, number, number]; piece: string };
type CellTable = { cells: Cell[]; partners: number[][]; byFacelet: Map<number, number>; pieceCells: Map<string, number[]> };

const pieceKey = (cubie: [number, number, number]) => cubie.join(",");

function buildTable(names: readonly string[], kind: BldPieceKind): CellTable {
  const cells: Cell[] = names.map(name => {
    const face = name[0] as Face;
    const faces = new Set(name.split("") as Face[]);
    const hit = FACELETS.find(item => item.face === face && cubieFaces(item.cubie).length === name.length && cubieFaces(item.cubie).every(f => faces.has(f)));
    if (!hit) throw new Error(`Ô ${name} không có facelet`);
    return { facelet: hit.offset, face, cubie: hit.cubie, piece: pieceKey(hit.cubie) };
  });
  const pieceCells = new Map<string, number[]>();
  cells.forEach((cell, index) => pieceCells.set(cell.piece, [...(pieceCells.get(cell.piece) ?? []), index]));
  const partners = cells.map((cell, index) => {
    const others = pieceCells.get(cell.piece)!.filter(other => other !== index);
    if (kind === "edge") return others;
    // Góc: sắp hai sticker còn lại theo chiều kim đồng hồ nhìn từ ngoài vào, để căn đúng giữa hai góc khác tay.
    const [cx, cy, cz] = cell.cubie;
    const normal = FACE_NORMAL[cell.face];
    const turn = (other: number) => {
      const target = FACE_NORMAL[cells[other].face];
      const cross = [normal[1] * target[2] - normal[2] * target[1], normal[2] * target[0] - normal[0] * target[2], normal[0] * target[1] - normal[1] * target[0]];
      return cross[0] * cx + cross[1] * cy + cross[2] * cz;
    };
    return [...others].sort((left, right) => turn(right) - turn(left));
  });
  const byFacelet = new Map(cells.map((cell, index) => [cell.facelet, index]));
  return { cells, partners, byFacelet, pieceCells };
}

const TABLES: Record<BldPieceKind, CellTable> = { edge: buildTable(SPEFFZ_EDGE_CELLS, "edge"), corner: buildTable(SPEFFZ_CORNER_CELLS, "corner") };

export const cellFacelet = (kind: BldPieceKind, cell: number) => TABLES[kind].cells[cell].facelet;
export const cellPartners = (kind: BldPieceKind, cell: number) => TABLES[kind].partners[cell];
export const cellPiece = (kind: BldPieceKind, cell: number) => TABLES[kind].cells[cell].piece;
export const cellName = (kind: BldPieceKind, cell: number) => (kind === "edge" ? SPEFFZ_EDGE_CELLS : SPEFFZ_CORNER_CELLS)[cell];
export const cellOfFacelet = (kind: BldPieceKind, facelet: number) => TABLES[kind].byFacelet.get(facelet);

/** Hoán vị ô do một nước xoay cơ bản gây ra, dùng để kiểm bảng facelet. */
export function moveCellPermutation(kind: BldPieceKind, move: string): number[] {
  const probe = Array.from({ length: 54 }, (_, index) => String.fromCharCode(0x100 + index)).join("");
  const moved = applyFastMovesRaw(probe, move);
  return TABLES[kind].cells.map(cell => {
    const source = moved.charCodeAt(cell.facelet) - 0x100;
    return TABLES[kind].byFacelet.get(source) ?? -1;
  });
}
function applyFastMovesRaw(state: string, move: string) {
  // applyFastMoves hoạt động trên ký tự bất kỳ vì chỉ hoán vị vị trí.
  return applyFastMoves(state, move);
}

// ---------------------------------------------------------------- Bảng chữ

export type LetterScheme = {
  edgeLetters: string[];
  cornerLetters: string[];
  /** Ô Speffz (0..23) của sticker buffer. */
  edgeBuffer: number;
  cornerBuffer: number;
};

export const DEFAULT_EDGE_BUFFER = 2; // UF
export const DEFAULT_CORNER_BUFFER = 2; // UFR

export function defaultLetterScheme(): LetterScheme {
  return { edgeLetters: SPEFFZ_LETTERS.split(""), cornerLetters: SPEFFZ_LETTERS.split(""), edgeBuffer: DEFAULT_EDGE_BUFFER, cornerBuffer: DEFAULT_CORNER_BUFFER };
}

function cleanLetters(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || raw.length !== CELL_COUNT) return null;
  const letters = raw.map(item => (typeof item === "string" ? Array.from(item.trim().toUpperCase())[0] ?? "" : ""));
  if (letters.some(letter => !letter || /\s|[(),]/.test(letter))) return null;
  return new Set(letters).size === CELL_COUNT ? letters : null;
}

/** Dữ liệu hỏng hoặc trùng chữ thì quay về bảng Speffz mặc định cho phần đó. */
export function normalizeLetterScheme(raw: unknown): LetterScheme {
  const fallback = defaultLetterScheme();
  if (!raw || typeof raw !== "object") return fallback;
  const value = raw as Record<string, unknown>;
  const buffer = (candidate: unknown, base: number) => (Number.isInteger(candidate) && (candidate as number) >= 0 && (candidate as number) < CELL_COUNT ? (candidate as number) : base);
  return {
    edgeLetters: cleanLetters(value.edgeLetters) ?? fallback.edgeLetters,
    cornerLetters: cleanLetters(value.cornerLetters) ?? fallback.cornerLetters,
    edgeBuffer: buffer(value.edgeBuffer, fallback.edgeBuffer),
    cornerBuffer: buffer(value.cornerBuffer, fallback.cornerBuffer),
  };
}

export const isDefaultLetterScheme = (scheme: LetterScheme) => JSON.stringify(scheme) === JSON.stringify(defaultLetterScheme());

export function schemeLetters(scheme: LetterScheme, kind: BldPieceKind) { return kind === "edge" ? scheme.edgeLetters : scheme.cornerLetters; }
export function schemeBuffer(scheme: LetterScheme, kind: BldPieceKind) { return kind === "edge" ? scheme.edgeBuffer : scheme.cornerBuffer; }

/**
 * Chữ dùng được trong bảng chữ: một ký tự mà ô nhập memo không lọc mất và lúc lưu không bị từ chối.
 * Dấu phẩy chẳng hạn làm cả bộ quay về Speffz khi lưu, còn dấu gạch ngang thì lưu được nhưng không gõ được trong memo.
 */
export function isSchemeLetter(letter: string): boolean {
  return Array.from(letter).length === 1 && !/[\s(),]/.test(letter) && parseMemoLetters(letter).length === 1;
}

/** Tách chuỗi nhập thành từng chữ; bỏ khoảng trắng, dấu phẩy, dấu ngoặc. */
export function parseMemoLetters(text: string): string[] {
  return Array.from(text.toUpperCase()).filter(char => !/[\s,.;:()[\]\-_/]/.test(char));
}

export function memoToCells(letters: string[], scheme: LetterScheme, kind: BldPieceKind): (number | null)[] {
  const table = schemeLetters(scheme, kind);
  return letters.map(letter => { const index = table.indexOf(letter); return index < 0 ? null : index; });
}

export function formatMemo(letters: string[], pair = 2) {
  const groups: string[] = [];
  for (let i = 0; i < letters.length; i += pair) groups.push(letters.slice(i, i + pair).join(""));
  return groups.join(" ");
}

// ---------------------------------------------------------------- Trạng thái mảnh

/** state[ô] = ô mà sticker đang nằm ở đó thuộc về (danh tính sticker). */
export type PieceState = number[];

function homeLookup(kind: BldPieceKind) {
  const { cells, pieceCells } = TABLES[kind];
  // Chuỗi màu gốc của từng khối: dùng toạ độ solved của mỗi facelet.
  const solvedFace = (facelet: number) => FACE_ORDER[Math.floor(facelet / 9)];
  const byColors = new Map<string, number[]>();
  for (const [, indexes] of pieceCells) {
    const key = indexes.map(index => solvedFace(cells[index].facelet)).sort().join("");
    byColors.set(key, indexes);
  }
  return { byColors, solvedFace };
}
const HOME = { edge: homeLookup("edge"), corner: homeLookup("corner") };

/** Đọc danh tính sticker của khối 54 ký tự (màu theo mặt U R F D L B). Trả null nếu không hợp lệ. */
export function pieceStateOf(state: string, kind: BldPieceKind): PieceState | null {
  if (state.length !== 54) return null;
  const centers = [4, 13, 22, 31, 40, 49].map(index => state[index]);
  const faceOfColor = new Map(centers.map((color, index) => [color, FACE_ORDER[index]]));
  if (faceOfColor.size !== 6) return null;
  const table = TABLES[kind];
  const home = HOME[kind];
  const result: number[] = Array.from({ length: CELL_COUNT }, () => -1);
  for (const [, indexes] of table.pieceCells) {
    const faces = indexes.map(index => faceOfColor.get(state[table.cells[index].facelet]));
    if (faces.some(face => !face)) return null;
    const home_ = home.byColors.get([...faces as Face[]].sort().join(""));
    if (!home_) return null;
    for (const index of indexes) {
      const face = faceOfColor.get(state[table.cells[index].facelet])!;
      const target = home_.find(candidate => home.solvedFace(table.cells[candidate].facelet) === face);
      if (target === undefined) return null;
      result[index] = target;
    }
  }
  return result.every(value => value >= 0) ? result : null;
}

export function applyMemoSwap(state: PieceState, kind: BldPieceKind, buffer: number, target: number): PieceState {
  const next = [...state];
  const table = TABLES[kind];
  const swap = (a: number, b: number) => { [next[a], next[b]] = [next[b], next[a]]; };
  swap(buffer, target);
  const bufferPartners = table.partners[buffer];
  const targetPartners = table.partners[target];
  bufferPartners.forEach((partner, index) => swap(partner, targetPartners[index]));
  return next;
}

const samePiece = (kind: BldPieceKind, a: number, b: number) => TABLES[kind].cells[a].piece === TABLES[kind].cells[b].piece;
/** Mảnh ở ô `cell` đã nằm đúng khối (có thể lệch hướng). */
function pieceHome(state: PieceState, kind: BldPieceKind, cell: number) { return samePiece(kind, state[cell], cell); }

/** Tập ô còn lệch hướng tại chỗ: mảnh đúng khối nhưng sticker sai ô. */
function inPlaceMisoriented(state: PieceState, kind: BldPieceKind, buffer: number) {
  // Bỏ qua mảnh buffer: hướng cuối của nó do bất biến tổng hướng quyết định, xử lý bằng thuật toán lật/xoay.
  return state.map((identity, cell) => (!samePiece(kind, cell, buffer) && pieceHome(state, kind, cell) && identity !== cell ? cell : -1)).filter(cell => cell >= 0).join(",");
}

// ---------------------------------------------------------------- Tạo memo chuẩn

export function referenceMemoCells(initial: PieceState, kind: BldPieceKind, buffer: number): number[] {
  const table = TABLES[kind];
  const expectedResidual = inPlaceMisoriented(initial, kind, buffer);
  // Tìm memo theo kiểu quay lui: chọn sticker phá chu trình sao cho cuối cùng buffer cũng đúng hướng.
  const search = (start: PieceState, prefix: number[], depth: number): number[] | null => {
    let state = start;
    const memo = [...prefix];
    for (let guard = 0; guard < 40 && !pieceHome(state, kind, buffer); guard += 1) {
      const target = state[buffer];
      memo.push(target);
      state = applyMemoSwap(state, kind, buffer, target);
    }
    const firstUnsolved = Array.from({ length: CELL_COUNT }, (_, cell) => cell).find(cell => !samePiece(kind, cell, buffer) && !pieceHome(state, kind, cell));
    if (firstUnsolved === undefined) return inPlaceMisoriented(state, kind, buffer) === expectedResidual ? memo : null;
    if (depth > 8) return null;
    const stickers = table.pieceCells.get(table.cells[firstUnsolved].piece)!;
    for (const sticker of [firstUnsolved, ...stickers.filter(cell => cell !== firstUnsolved)]) {
      const found = search(applyMemoSwap(state, kind, buffer, sticker), [...memo, sticker], depth + 1);
      if (found) return found;
    }
    return null;
  };
  return search(initial, [], 0) ?? [];
}

// ---------------------------------------------------------------- Chấm bài

export type MemoVerdict = {
  ok: boolean;
  /** Vị trí chữ sai đầu tiên (0-based); bằng độ dài nếu thiếu chữ; -1 nếu đúng. */
  wrongIndex: number;
  reason: "ok" | "unknownLetter" | "bufferLetter" | "wrongLetter" | "incomplete" | "orientation";
};

export function checkMemo(initial: PieceState, kind: BldPieceKind, buffer: number, cells: (number | null)[]): MemoVerdict {
  const table = TABLES[kind];
  const expectedResidual = inPlaceMisoriented(initial, kind, buffer);
  let state = initial;
  let firstBreak = -1;
  for (let index = 0; index < cells.length; index += 1) {
    const target = cells[index];
    if (target === null) return { ok: false, wrongIndex: index, reason: "unknownLetter" };
    if (samePiece(kind, target, buffer)) return { ok: false, wrongIndex: index, reason: "bufferLetter" };
    const bufferHome = pieceHome(state, kind, buffer);
    if (bufferHome) {
      if (pieceHome(state, kind, target)) return { ok: false, wrongIndex: index, reason: "wrongLetter" };
      if (firstBreak < 0) firstBreak = index;
    } else if (state[buffer] !== target) {
      return { ok: false, wrongIndex: index, reason: "wrongLetter" };
    }
    state = applyMemoSwap(state, kind, buffer, target);
  }
  const unsolved = state.some((_, cell) => !pieceHome(state, kind, cell));
  if (unsolved) return { ok: false, wrongIndex: cells.length, reason: "incomplete" };
  if (inPlaceMisoriented(state, kind, buffer) !== expectedResidual) return { ok: false, wrongIndex: firstBreak >= 0 ? firstBreak : cells.length, reason: "orientation" };
  void table;
  return { ok: true, wrongIndex: -1, reason: "ok" };
}

export function toLetters(cells: number[], scheme: LetterScheme, kind: BldPieceKind) {
  const table = schemeLetters(scheme, kind);
  return cells.map(cell => table[cell]);
}

export type BldMemoSet = { kind: BldPieceKind; initial: PieceState; reference: number[] };

export function analyzeScramble(scramble: string, scheme: LetterScheme): { edge: BldMemoSet; corner: BldMemoSet; state: string; parity: boolean } | null {
  const state = applyFastMoves("UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB", scramble);
  const edgeState = pieceStateOf(state, "edge");
  const cornerState = pieceStateOf(state, "corner");
  if (!edgeState || !cornerState) return null;
  const edge = referenceMemoCells(edgeState, "edge", scheme.edgeBuffer);
  const corner = referenceMemoCells(cornerState, "corner", scheme.cornerBuffer);
  return { edge: { kind: "edge", initial: edgeState, reference: edge }, corner: { kind: "corner", initial: cornerState, reference: corner }, state, parity: edge.length % 2 === 1 };
}
