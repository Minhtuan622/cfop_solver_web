import { describe, expect, it } from "vitest";
import { buildPdf } from "./pdfWriter";

const jpeg = (size: number) => Uint8Array.from({ length: size }, (_, index) => (index === 0 ? 0xff : index === 1 ? 0xd8 : index % 251));
const decode = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);

describe("buildPdf", () => {
  it("ghi header, số trang và trailer đúng", () => {
    const pdf = buildPdf([{ jpeg: jpeg(300), widthPx: 100, heightPx: 140 }, { jpeg: jpeg(500), widthPx: 100, heightPx: 140 }], { title: "Bảng OLL" });
    const source = decode(pdf);
    expect(source.startsWith("%PDF-1.4")).toBe(true);
    expect(source).toContain("/Count 2");
    expect(source.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(source).toContain("/Size 10");
    expect((source.match(/\/Subtype \/Image/g) ?? []).length).toBe(2);
    expect(source).toContain("/Title <FEFF");
  });

  it("bảng xref trỏ đúng tới từng đối tượng", () => {
    const pdf = buildPdf([{ jpeg: jpeg(321), widthPx: 10, heightPx: 14 }]);
    const source = decode(pdf);
    const startxref = Number(/startxref\n(\d+)/.exec(source)?.[1]);
    expect(source.slice(startxref, startxref + 4)).toBe("xref");
    const entries = source.slice(startxref).split("\n").filter(line => /^\d{10} 00000 n $/.test(line));
    expect(entries).toHaveLength(6);
    entries.forEach((line, index) => {
      expect(source.slice(Number(line.slice(0, 10))).startsWith(`${index + 1} 0 obj`)).toBe(true);
    });
  });

  it("giữ nguyên byte JPEG và khai báo đúng độ dài", () => {
    const data = jpeg(777);
    const pdf = buildPdf([{ jpeg: data, widthPx: 7, heightPx: 7 }]);
    const source = decode(pdf);
    expect(source).toContain("/Length 777");
    const start = source.indexOf("stream\n", source.indexOf("/DCTDecode")) + "stream\n".length;
    expect(Array.from(pdf.slice(start, start + 777))).toEqual(Array.from(data));
  });

  it("từ chối PDF không có trang", () => {
    expect(() => buildPdf([])).toThrow();
  });
});
