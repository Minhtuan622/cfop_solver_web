/**
 * Trình duyệt chặn lưu trữ (chặn cookie, WebView tắt DOM storage) thì chỉ cần
 * đọc `localStorage` là ném lỗi và cả trang trắng. Thay bằng bộ nhớ tạm trong
 * phiên để web vẫn dùng được; tiến độ chỉ không được giữ lại.
 * Phải được import đầu tiên trong main.tsx.
 */
export function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    key: index => Array.from(items.keys())[index] ?? null,
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, String(value)),
    removeItem: key => void items.delete(key),
    clear: () => items.clear(),
  };
}

export function ensureStorage(target: object) {
  for (const name of ["localStorage", "sessionStorage"] as const) {
    try {
      const storage = (target as Window)[name];
      storage.getItem("cfop-probe");
    } catch {
      Object.defineProperty(target, name, { configurable: true, value: memoryStorage() });
    }
  }
}

if (typeof window !== "undefined") ensureStorage(window);
