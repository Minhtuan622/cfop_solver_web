/**
 * Khối đang tô dở của tab này. Tô 54 ô mất công, nên rời trang rồi quay lại (hay tải lại) không được mất.
 */
const KEY = "cfop-solver-state-draft";

export function readStateDraft(): string | null {
  try {
    const saved = window.sessionStorage.getItem(KEY);
    return saved && /^[URFDLB]{54}$/.test(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function writeStateDraft(state: string) {
  try {
    window.sessionStorage.setItem(KEY, state);
  } catch {
    // Trình duyệt chặn lưu trữ: chỉ mất việc giữ bản tô dở.
  }
}
