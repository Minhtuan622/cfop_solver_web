import { CUBE_COLORS } from "@/features/puzzle-3d/lib/cubeColors";
import type { PdfJpegPage } from "@/lib/pdfWriter";
import { SHEET_COLUMNS, SHEET_ROWS_PER_PAGE, type SheetEntry } from "./cfopSheet";

export const PAGE_MM = { width: 210, height: 297 } as const;
const MARGIN_MM = 10;
const HEADER_MM = 16;
const CELL_W_MM = (PAGE_MM.width - MARGIN_MM * 2) / SHEET_COLUMNS;
const CELL_H_MM = 40;
const DIAGRAM_MM = 20;
const MAX_ALGORITHM_LINES = 3;
const FONT = '"Be Vietnam Pro", system-ui, -apple-system, "Segoe UI", sans-serif';
const INK = "#111111";
const MUTED = "#555555";
const UNORIENTED = "#4b5563";

const LAST_LAYER = new Set(["oll", "pll", "coll", "ollcp", "oh-oll", "oh-pll"]);

export type SheetPageText = { title: string; brand: string; footer: string; page: string; customMark: string };

type Ctx = CanvasRenderingContext2D;

function isLight(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

function sticker(ctx: Ctx, x: number, y: number, w: number, h: number, letter: string, mode: "label" | "orientation", line: number) {
  const orientation = mode === "orientation";
  const fill = orientation ? (letter === "U" ? CUBE_COLORS.U : UNORIENTED) : (CUBE_COLORS[letter] ?? "#888888");
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.lineWidth = line;
  ctx.strokeStyle = INK;
  ctx.strokeRect(x, y, w, h);
  if (orientation) return;
  // In trắng đen vẫn đọc được: mỗi sticker ghi tên mặt của nó.
  ctx.fillStyle = isLight(fill) ? INK : "#ffffff";
  ctx.font = `700 ${Math.min(w, h) * 0.62}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(letter, x + w / 2, y + h / 2 + Math.min(w, h) * 0.04);
}

/** Nhìn từ trên xuống: mặt U ở giữa, hàng trên cùng của bốn mặt bên bao quanh. */
function drawLastLayer(ctx: Ctx, state: string, x: number, y: number, size: number, mode: "label" | "orientation") {
  const gap = size * 0.025;
  const strip = size * 0.11;
  const spacing = size * 0.012;
  const cell = (size - 2 * strip - 2 * gap - 2 * spacing) / 3;
  const line = Math.max(1, size * 0.012);
  const inner = strip + gap;
  const at = (index: number) => inner + index * (cell + spacing);
  for (let row = 0; row < 3; row += 1)
    for (let col = 0; col < 3; col += 1) sticker(ctx, x + at(col), y + at(row), cell, cell, state[row * 3 + col], mode, line);
  // B ở trên (đọc từ phải sang trái), F ở dưới, L bên trái (từ trên xuống), R bên phải (từ sau ra trước).
  const back = [47, 46, 45];
  const front = [18, 19, 20];
  const left = [36, 37, 38];
  const right = [11, 10, 9];
  for (let i = 0; i < 3; i += 1) {
    sticker(ctx, x + at(i), y, cell, strip, state[back[i]], mode, line);
    sticker(ctx, x + at(i), y + size - strip, cell, strip, state[front[i]], mode, line);
    sticker(ctx, x, y + at(i), strip, cell, state[left[i]], mode, line);
    sticker(ctx, x + size - strip, y + at(i), strip, cell, state[right[i]], mode, line);
  }
}

type F2lSlot = "FR" | "BR" | "BL" | "FL";

/** Ô F2L cần nhìn: hai mặt bên kề ô (trái, phải) và số lần xoay mặt U để mặt trái nằm dưới. */
const F2L_VIEWS: Record<F2lSlot, { left: number; right: number; turns: number; corner: [number, string][] }> = {
  FR: { left: 18, right: 9, turns: 0, corner: [[29, "D"], [26, "F"], [15, "R"]] },
  BR: { left: 9, right: 45, turns: 1, corner: [[35, "D"], [17, "R"], [51, "B"]] },
  BL: { left: 45, right: 36, turns: 2, corner: [[33, "D"], [53, "B"], [42, "L"]] },
  FL: { left: 36, right: 18, turns: 3, corner: [[27, "D"], [44, "L"], [24, "F"]] },
};

/** Ô chứa cặp đang xét: ô đầu tiên có góc tầng D chưa về đúng chỗ; mặc định là FR. */
export function f2lSlot(state: string): F2lSlot {
  for (const slot of ["FR", "BR", "BL", "FL"] as const)
    if (F2L_VIEWS[slot].corner.some(([index, color]) => state[index] !== color)) return slot;
  return "FR";
}

function rotateFaceClockwise(face: string[], turns: number) {
  let current = face;
  for (let turn = 0; turn < turns; turn += 1) {
    const next: string[] = [];
    for (let row = 0; row < 3; row += 1) for (let col = 0; col < 3; col += 1) next.push(current[(2 - col) * 3 + row]);
    current = next;
  }
  return current;
}

/** Mặt U ở trên, hai mặt bên kề ô của cặp ở dưới: đủ để thấy cặp F2L và ô của nó. */
function drawSlotView(ctx: Ctx, state: string, x: number, y: number, size: number) {
  const view = F2L_VIEWS[f2lSlot(state)];
  const spacing = size * 0.012;
  const cell = (size - 5 * spacing) / 6;
  const line = Math.max(1, size * 0.01);
  const faces: { stickers: string[]; col: number; row: number }[] = [
    { stickers: rotateFaceClockwise(state.slice(0, 9).split(""), view.turns), col: 0, row: 0 },
    { stickers: state.slice(view.left, view.left + 9).split(""), col: 0, row: 3 },
    { stickers: state.slice(view.right, view.right + 9).split(""), col: 3, row: 3 },
  ];
  for (const { stickers, col: colStart, row: rowStart } of faces)
    for (let row = 0; row < 3; row += 1)
      for (let col = 0; col < 3; col += 1)
        sticker(ctx, x + (colStart + col) * (cell + spacing), y + (rowStart + row) * (cell + spacing), cell, cell, stickers[row * 3 + col], "label", line);
}

export function drawCaseDiagram(ctx: Ctx, entry: Pick<SheetEntry, "family" | "state">, x: number, y: number, size: number) {
  const state = entry.state.length === 54 ? entry.state : "";
  if (!state) return;
  if (!LAST_LAYER.has(entry.family)) drawSlotView(ctx, state, x, y, size);
  else drawLastLayer(ctx, state, x, y, size, entry.family === "oll" || entry.family === "oh-oll" ? "orientation" : "label");
}

function wrap(ctx: Ctx, algorithm: string, width: number, maxLines: number): string[] {
  const words = algorithm.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  let index = 0;
  for (; index < words.length; index += 1) {
    const next = current ? `${current} ${words[index]}` : words[index];
    if (current && ctx.measureText(next).width > width) {
      lines.push(current);
      current = words[index];
      if (lines.length === maxLines) break;
    } else current = next;
  }
  if (lines.length < maxLines) {
    if (current) lines.push(current);
    return lines;
  }
  const last = lines[maxLines - 1];
  lines[maxLines - 1] = `${last} …`;
  return lines;
}

/** Vẽ một trang A4 lên canvas đã đặt kích thước `PAGE_MM * pxPerMm`. */
export function drawSheetPage(ctx: Ctx, entries: readonly SheetEntry[], text: SheetPageText, pxPerMm: number) {
  const mm = (value: number) => value * pxPerMm;
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, mm(PAGE_MM.width), mm(PAGE_MM.height));

  ctx.fillStyle = INK;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.font = `700 ${mm(5.2)}px ${FONT}`;
  ctx.fillText(text.title, mm(MARGIN_MM), mm(MARGIN_MM + 5));
  ctx.textAlign = "right";
  ctx.fillStyle = MUTED;
  ctx.font = `600 ${mm(3)}px ${FONT}`;
  ctx.fillText(text.brand, mm(PAGE_MM.width - MARGIN_MM), mm(MARGIN_MM + 5));
  ctx.fillStyle = INK;
  ctx.fillRect(mm(MARGIN_MM), mm(MARGIN_MM + 8), mm(PAGE_MM.width - 2 * MARGIN_MM), Math.max(1, mm(0.25)));

  entries.slice(0, SHEET_COLUMNS * SHEET_ROWS_PER_PAGE).forEach((entry, index) => {
    const col = index % SHEET_COLUMNS;
    const row = Math.floor(index / SHEET_COLUMNS);
    const left = MARGIN_MM + col * CELL_W_MM;
    const top = MARGIN_MM + HEADER_MM + row * CELL_H_MM;
    drawCaseDiagram(ctx, entry, mm(left + (CELL_W_MM - DIAGRAM_MM) / 2), mm(top + 1), mm(DIAGRAM_MM));

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = INK;
    ctx.font = `700 ${mm(3.1)}px ${FONT}`;
    ctx.fillText(`${entry.name}${entry.custom ? ` ${text.customMark}` : ""}`, mm(left + CELL_W_MM / 2), mm(top + 25), mm(CELL_W_MM - 2));
    ctx.font = `500 ${mm(2.8)}px ${FONT}`;
    ctx.fillStyle = INK;
    wrap(ctx, entry.algorithm, mm(CELL_W_MM - 3), MAX_ALGORITHM_LINES).forEach((line, lineIndex) => {
      ctx.fillText(line, mm(left + CELL_W_MM / 2), mm(top + 29.2 + lineIndex * 3.4), mm(CELL_W_MM - 2));
    });
  });

  ctx.fillStyle = MUTED;
  ctx.font = `500 ${mm(2.8)}px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(text.footer, mm(MARGIN_MM), mm(PAGE_MM.height - 7));
  ctx.textAlign = "right";
  ctx.fillText(text.page, mm(PAGE_MM.width - MARGIN_MM), mm(PAGE_MM.height - 7));
  ctx.restore();
}

/** Đợi font của app tải xong để chữ tiếng Việt trên canvas dùng đúng font. */
async function fontsReady() {
  try {
    await document.fonts?.load(`600 16px "Be Vietnam Pro"`);
    await document.fonts?.ready;
  } catch {
    // Không có font thì canvas dùng font hệ thống.
  }
}

export async function renderSheetCanvases(
  pages: readonly (readonly SheetEntry[])[],
  textFor: (pageIndex: number, pageCount: number) => SheetPageText,
  pxPerMm = 6,
): Promise<HTMLCanvasElement[]> {
  await fontsReady();
  return pages.map((entries, index) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(PAGE_MM.width * pxPerMm);
    canvas.height = Math.round(PAGE_MM.height * pxPerMm);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D is not available");
    drawSheetPage(ctx, entries, textFor(index, pages.length), pxPerMm);
    return canvas;
  });
}

export async function canvasesToJpegPages(canvases: readonly HTMLCanvasElement[], quality = 0.92): Promise<PdfJpegPage[]> {
  return Promise.all(
    canvases.map(
      canvas =>
        new Promise<PdfJpegPage>((resolve, reject) => {
          canvas.toBlob(
            async blob => {
              if (!blob) return reject(new Error("Cannot encode the page"));
              resolve({ jpeg: new Uint8Array(await blob.arrayBuffer()), widthPx: canvas.width, heightPx: canvas.height });
            },
            "image/jpeg",
            quality,
          );
        }),
    ),
  );
}
