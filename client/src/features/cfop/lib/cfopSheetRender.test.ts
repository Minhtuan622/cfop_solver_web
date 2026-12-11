import { describe, expect, it } from "vitest";
import { CFOP_CATALOG } from "./cfopCatalog";
import { buildSheetEntries, SHEET_PER_PAGE } from "./cfopSheet";
import { drawSheetPage, PAGE_MM } from "./cfopSheetRender";

/** Ngữ cảnh canvas giả ghi lại lời gọi, đủ để kiểm bố cục mà không cần trình duyệt. */
function recorder() {
  const texts: string[] = [];
  const rects: { fillStyle: string; width: number; height: number }[] = [];
  const state: Record<string, unknown> = { fillStyle: "", font: "" };
  const ctx = new Proxy(state, {
    get(target, key: string) {
      if (key === "measureText") return (value: string) => ({ width: value.length * 6 });
      if (key === "fillText") return (value: string) => void texts.push(value);
      if (key === "fillRect") return (_x: number, _y: number, width: number, height: number) => void rects.push({ fillStyle: String(target.fillStyle), width, height });
      if (key in target) return target[key];
      return () => undefined;
    },
    set(target, key: string, value) {
      target[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, texts, rects };
}

const text = { title: "Bảng OLL", brand: "CFOP Solver Studio", footer: "In ngày 11/12/2026", page: "Trang 1/3", customMark: "★" };
const entries = (family: "oll" | "pll" | "f2l") => buildSheetEntries({ cases: CFOP_CATALOG, family, scope: "all", custom: {}, practicedKeys: new Set(), masteredKeys: new Set() });

describe("drawSheetPage", () => {
  it("vẽ tiêu đề, chân trang và tên từng case", () => {
    const { ctx, texts } = recorder();
    const page = entries("oll").slice(0, SHEET_PER_PAGE);
    drawSheetPage(ctx, page, text, 6);
    expect(texts).toEqual(expect.arrayContaining([text.title, text.brand, text.footer, text.page]));
    for (const entry of page) expect(texts).toContain(entry.name);
  });

  it("OLL tô sticker vàng và xám, không ghi chữ lên sticker", () => {
    const { ctx, texts, rects } = recorder();
    drawSheetPage(ctx, entries("oll").slice(0, 1), text, 6);
    expect(rects.some(rect => rect.fillStyle === "#ffd500")).toBe(true);
    expect(rects.some(rect => rect.fillStyle === "#4b5563")).toBe(true);
    expect(texts.filter(value => value.length === 1)).toEqual([]);
  });

  it("PLL và F2L ghi tên mặt lên sticker để in trắng đen vẫn đọc được", () => {
    for (const family of ["pll", "f2l"] as const) {
      const { ctx, texts } = recorder();
      drawSheetPage(ctx, entries(family).slice(0, 1), text, 6);
      expect(texts.filter(value => /^[URFDLB]$/.test(value)).length).toBeGreaterThanOrEqual(9);
    }
  });

  it("đánh dấu công thức riêng và cắt công thức quá dài", () => {
    const { ctx, texts } = recorder();
    const base = entries("oll")[0];
    drawSheetPage(ctx, [{ ...base, custom: true, algorithm: "R U ".repeat(60).trim() }], text, 6);
    expect(texts).toContain(`${base.name} ★`);
    expect(texts.some(value => value.endsWith("…"))).toBe(true);
  });

  it("nằm gọn trong khổ A4", () => {
    expect(PAGE_MM).toEqual({ width: 210, height: 297 });
    expect(SHEET_PER_PAGE).toBe(24);
  });
});

describe("f2lSlot", () => {
  it("nhận đúng ô có góc tầng D chưa về chỗ", async () => {
    const { f2lSlot } = await import("./cfopSheetRender");
    const solved = "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";
    expect(f2lSlot(solved)).toBe("FR");
    const swap = (state: string, index: number, letter: string) => state.slice(0, index) + letter + state.slice(index + 1);
    expect(f2lSlot(swap(solved, 29, "U"))).toBe("FR");
    expect(f2lSlot(swap(solved, 35, "U"))).toBe("BR");
    expect(f2lSlot(swap(solved, 33, "U"))).toBe("BL");
    expect(f2lSlot(swap(solved, 27, "U"))).toBe("FL");
  });
});
