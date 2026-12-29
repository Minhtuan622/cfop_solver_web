import type { RankingsFilterState } from "../components/RankingsFilters";

/**
 * Bộ lọc, số hàng đã mở và vị trí cuộn của bảng xếp hạng, gắn vào đúng mục lịch sử trình duyệt đang xem.
 * Mở một người rồi bấm Quay lại là về đúng chỗ; không thêm khoá lưu trữ, không đổi địa chỉ.
 */
const KEY = "wcaRankings";

export type RankingsMemory = {
  filters: RankingsFilterState;
  limit: number;
  scroll: { page: number; panel: number };
};

const historyState = (): Record<string, unknown> => {
  const state: unknown = window.history.state;
  return typeof state === "object" && state !== null ? (state as Record<string, unknown>) : {};
};

export function readRankingsMemory(): RankingsMemory | null {
  const saved = historyState()[KEY] as Partial<RankingsMemory> | undefined;
  if (!saved || typeof saved !== "object" || !saved.filters || !saved.scroll) return null;
  return saved as RankingsMemory;
}

export function writeRankingsMemory(memory: RankingsMemory) {
  try {
    window.history.replaceState({ ...historyState(), [KEY]: memory }, "");
  } catch {
    // Trình duyệt giới hạn số lần ghi lịch sử (gõ rất nhanh) thì lần ghi sau sẽ bù.
  }
}

/** Cuộn lại chỗ cũ, thử vài nhịp vì danh sách có thể chưa dựng xong; người dùng tự cuộn thì thôi. */
export function restoreScroll(scroll: RankingsMemory["scroll"], panel: () => HTMLElement | null): () => void {
  let timer = 0;
  let tries = 0;
  const events = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
  const stop = () => {
    window.clearTimeout(timer);
    for (const type of events) window.removeEventListener(type, stop);
  };
  const step = () => {
    const box = panel();
    if (scroll.page > 0) window.scrollTo(0, scroll.page);
    if (box && scroll.panel > 0) box.scrollTop = scroll.panel;
    const there = Math.abs(window.scrollY - scroll.page) < 2 && (!box || Math.abs(box.scrollTop - scroll.panel) < 2);
    if (there || (tries += 1) > 40) return stop();
    timer = window.setTimeout(step, 50);
  };
  for (const type of events) window.addEventListener(type, stop, { passive: true });
  step();
  return stop;
}
