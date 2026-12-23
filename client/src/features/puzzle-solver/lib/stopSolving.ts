/**
 * Các bộ giải chạy lâu (Megaminx, khối lớn) đăng ký cách tự dừng khi đang bận, để nút "Dừng", việc đổi scramble
 * hay rời trang không bỏ lại một worker tính tiếp khiến lượt giải sau phải xếp hàng.
 */
export class SolveStoppedError extends Error {
  constructor() {
    super("solve-stopped");
  }
}

const stoppers = new Set<() => void>();

export function onStopSolving(stop: () => void): () => void {
  stoppers.add(stop);
  return () => void stoppers.delete(stop);
}

export function stopSolving() {
  for (const stop of [...stoppers]) stop();
  stoppers.clear();
}
