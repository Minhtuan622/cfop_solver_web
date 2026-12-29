/** Số lượt đang có mà file sao lưu không chứa. File không đúng dạng thì trả 0, để bước khôi phục báo lỗi. */
export function missingFromBackup(current: readonly { id: string }[], payload: unknown): number {
  const list = Array.isArray(payload) ? payload : (payload as { entries?: unknown } | null)?.entries;
  if (!Array.isArray(list)) return 0;
  const ids = new Set(list.map(item => (item as { id?: unknown } | null)?.id));
  return current.filter(entry => !ids.has(entry.id)).length;
}

/** Số lượt có trong tệp sao lưu, để nói trước khi khôi phục. */
export function backupSize(payload: unknown): number {
  const list = Array.isArray(payload) ? payload : (payload as { entries?: unknown } | null)?.entries;
  return Array.isArray(list) ? list.length : 0;
}
