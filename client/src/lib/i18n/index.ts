import { baseWords, loaders } from "./base";

export type Language = "vi" | "en";
export type WordPair = [string, string];
export type Dictionary = Record<string, WordPair>;
export type WordParams = Record<string, string | number>;
export type Translate = (key: string, params?: WordParams) => string;

/**
 * Từ điển nạp ngay khi mở app. Nội dung bài học của các lộ trình 2×2, 4×4 đến 7×7 và các event WCA khác
 * nằm trong `learnPack.ts`; trang Học tự nạp gói đó qua `registerWords` để lần tải đầu nhẹ hơn.
 */
export const words: Dictionary = { ...baseWords };

/** Bảng chữ một ngôn ngữ đã tải (chỉ có ở bản build). */
const tables: Partial<Record<Language, Record<string, string>>> = {};

/** Tải bảng chữ của một ngôn ngữ trước khi hiện nó. Dev và test có sẵn chữ nên không phải tải gì. */
export async function loadLanguage(language: Language): Promise<void> {
  const load = loaders[language];
  if (load && !tables[language]) tables[language] = (await load()).default;
}

/** Gộp thêm một gói từ vào từ điển. Gọi lúc module được nạp, trước khi trang dùng các khoá đó. */
export function registerWords(pack: Dictionary): void {
  Object.assign(words, pack);
}

export function translate(language: Language, key: string, params?: WordParams): string {
  // Hỏi ngôn ngữ chưa tải thì dùng bảng đang có, còn hơn hiện tên khoá.
  const table = tables[language] ?? tables.vi ?? tables.en;
  const text = words[key]?.[language === "vi" ? 0 : 1] ?? table?.[key];
  if (text === undefined) return key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}
