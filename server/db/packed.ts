import { gunzip, gzip } from "node:zlib";
import { promisify } from "node:util";

/**
 * Nén dữ liệu JSON lớn trước khi ghi vào MySQL, để vừa volume 0,5 GB của gói Free
 * (JSON của lịch sử bấm giờ và bản export WCA nén còn khoảng 1/10).
 */
const zip = promisify(gzip);
const unzip = promisify(gunzip);

/** Chặn dữ liệu nén giả làm phình bộ nhớ khi giải nén. */
const MAX_UNPACKED_BYTES = 64 * 1024 * 1024;

export async function packText(text: string): Promise<string> {
  return (await zip(Buffer.from(text, "utf8"))).toString("base64");
}

export async function unpackText(packed: string): Promise<string> {
  return (await unzip(Buffer.from(packed, "base64"), { maxOutputLength: MAX_UNPACKED_BYTES })).toString("utf8");
}

/** Dạng lưu trong cột kiểu `json`: {"__gz": "..."}. */
export async function packJson(value: unknown): Promise<{ __gz: string }> {
  return { __gz: await packText(JSON.stringify(value)) };
}

/** Đọc cả dòng đã nén lẫn dòng cũ còn lưu JSON thường. */
export async function unpackJson(value: unknown): Promise<unknown> {
  // MariaDB lưu kiểu `json` thành chữ nên driver trả về chuỗi.
  const stored = typeof value === "string" && value.startsWith('{"__gz":') ? (JSON.parse(value) as unknown) : value;
  const packed = (stored as { __gz?: unknown } | null | undefined)?.__gz;
  return typeof packed === "string" ? JSON.parse(await unpackText(packed)) : stored;
}
