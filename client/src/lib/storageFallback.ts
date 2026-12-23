/**
 * Trình duyệt chặn cookie và dữ liệu trang thì chỉ cần đọc `window.localStorage` đã ném lỗi, làm cả web trắng tinh.
 * Thay bằng bộ nhớ tạm để web vẫn chạy, và đánh dấu để báo người dùng rằng lượt giải sẽ không được giữ.
 * Phải được import trước mọi module khác trong main.tsx.
 */
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: key => data.get(key) ?? null,
    key: index => [...data.keys()][index] ?? null,
    removeItem: key => void data.delete(key),
    setItem: (key, value) => void data.set(key, String(value)),
  };
}

function replaceIfBlocked(name: "localStorage" | "sessionStorage") {
  try {
    void window[name].length;
    return false;
  } catch {
    Object.defineProperty(window, name, { configurable: true, value: memoryStorage() });
    return true;
  }
}

export const storageBlocked =
  typeof window !== "undefined" && ["localStorage", "sessionStorage"].map(name => replaceIfBlocked(name as "localStorage")).includes(true);
