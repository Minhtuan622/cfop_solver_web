/** Ghi PDF tối giản: mỗi trang A4 là một ảnh JPEG phủ kín trang. Không cần thư viện PDF và không dính vấn đề font tiếng Việt. */
export type PdfJpegPage = { jpeg: Uint8Array; widthPx: number; heightPx: number };

export const A4_WIDTH_PT = 595.28;
export const A4_HEIGHT_PT = 841.89;

const encoder = new TextEncoder();
const text = (value: string) => encoder.encode(value);

/** Chuỗi Unicode của PDF: UTF-16BE có BOM, viết dạng hex. */
function pdfTextString(value: string): string {
  let hex = "FEFF";
  for (let index = 0; index < value.length; index += 1) hex += value.charCodeAt(index).toString(16).padStart(4, "0").toUpperCase();
  return `<${hex}>`;
}

const num = (value: number) => (Math.round(value * 100) / 100).toString();

export function buildPdf(pages: readonly PdfJpegPage[], options: { title?: string } = {}): Uint8Array {
  if (!pages.length) throw new Error("A PDF needs at least one page");
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (chunk: Uint8Array) => {
    parts.push(chunk);
    length += chunk.length;
  };
  const object = (id: number, body: (Uint8Array | string)[]) => {
    offsets[id] = length;
    push(text(`${id} 0 obj\n`));
    for (const piece of body) push(typeof piece === "string" ? text(piece) : piece);
    push(text("\nendobj\n"));
  };

  // Số đối tượng: 1 Catalog, 2 Pages, 3 Info, rồi mỗi trang 3 đối tượng (trang, nội dung, ảnh).
  const pageObject = (index: number) => 4 + index * 3;
  push(text("%PDF-1.4\n%âãÏÓ\n"));
  object(1, ["<< /Type /Catalog /Pages 2 0 R >>"]);
  object(2, [`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, index) => `${pageObject(index)} 0 R`).join(" ")}] >>`]);
  object(3, [`<< /Producer (CFOP Solver Studio)${options.title ? ` /Title ${pdfTextString(options.title)}` : ""} >>`]);
  pages.forEach((page, index) => {
    const pageId = pageObject(index);
    const contentId = pageId + 1;
    const imageId = pageId + 2;
    object(pageId, [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(A4_WIDTH_PT)} ${num(A4_HEIGHT_PT)}] /Resources << /XObject << /Im0 ${imageId} 0 R >> /ProcSet [/PDF /ImageC] >> /Contents ${contentId} 0 R >>`,
    ]);
    const content = `q ${num(A4_WIDTH_PT)} 0 0 ${num(A4_HEIGHT_PT)} 0 0 cm /Im0 Do Q`;
    object(contentId, [`<< /Length ${content.length} >>\nstream\n${content}\nendstream`]);
    object(imageId, [
      `<< /Type /XObject /Subtype /Image /Width ${page.widthPx} /Height ${page.heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`,
      page.jpeg,
      "\nendstream",
    ]);
  });

  const objectCount = 3 + pages.length * 3;
  const xrefAt = length;
  let xref = `xref\n0 ${objectCount + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= objectCount; id += 1) xref += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  xref += `trailer\n<< /Size ${objectCount + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  push(text(xref));

  const output = new Uint8Array(length);
  let cursor = 0;
  for (const part of parts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  return output;
}
