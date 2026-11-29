const MOVE_PATTERN = /(?:[URFDLBMESxyz](?:w)?(?:2|')?)/g;

/** Tách chuỗi solution thành từng nước (cùng quy ước với MoveComposer). */
export function readMoves(value: string): string[] {
  return value.match(MOVE_PATTERN) ?? [];
}

export type LiveSolutionFrame = {
  /** Các nước áp dụng ngay, không hoạt ảnh. */
  setupMoves: string[];
  /** Các nước chạy hoạt ảnh sau đó. */
  animateMoves: string[];
};

/**
 * Chia danh sách nước đang nhập thành phần đã có sẵn trên khối và phần mới để xoay.
 * Chỉ nước vừa thêm vào cuối mới chạy hoạt ảnh; xoá hoặc sửa nước giữa chừng thì nhảy thẳng tới trạng thái mới.
 */
export function liveSolutionFrame(prev: readonly string[], next: readonly string[]): LiveSolutionFrame {
  const extended = next.length > prev.length && prev.every((move, index) => next[index] === move);
  return extended
    ? { setupMoves: [...prev], animateMoves: next.slice(prev.length) }
    : { setupMoves: [...next], animateMoves: [] };
}
