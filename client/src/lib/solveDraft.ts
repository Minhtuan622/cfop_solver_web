/** Lượt đã giải nhưng chưa nộp, giữ trong máy để đổi nội dung hay tải lại trang không được giải lại. */
export type SolveDraft = {
  elapsedMs: number;
  inspectionMs: number;
  automaticPenalty: "none" | "+2" | "DNF";
  penalty: "none" | "+2" | "DNF";
};

const PENALTIES = ["none", "+2", "DNF"];

export function loadSolveDraft(key: string): SolveDraft | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null") as SolveDraft | null;
    return value && Number.isFinite(value.elapsedMs) && Number.isFinite(value.inspectionMs) && PENALTIES.includes(value.penalty)
      ? value
      : null;
  } catch {
    return null;
  }
}

export function saveSolveDraft(key: string, draft: SolveDraft | null) {
  try {
    if (draft) localStorage.setItem(key, JSON.stringify(draft));
    else localStorage.removeItem(key);
  } catch {
    // Trình duyệt chặn bộ nhớ: lượt vẫn còn trong trang đang mở.
  }
}
