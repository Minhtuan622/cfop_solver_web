export type Experience = "new" | "fast";

const KEY = "cfop-experience-v1";

/** Người dùng đang học (new) hay đã giải được và muốn nhanh hơn (fast); chỉ đổi mặc định trên trang chủ. */
export function readExperience(): Experience | null {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === "new" || value === "fast" ? value : null;
  } catch {
    return null;
  }
}

export function writeExperience(value: Experience) {
  try {
    window.localStorage.setItem(KEY, value);
  } catch {
    // Trình duyệt chặn lưu trữ: bỏ qua, chỉ mất ghi nhớ.
  }
}
