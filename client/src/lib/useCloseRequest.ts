import { useEffect, useRef, useState } from "react";

type CloseWatcherLike = { onclose: (() => void) | null; destroy: () => void };
type CloseWatcherCtor = new () => CloseWatcherLike;

/**
 * Nút Back của Android đóng hộp thoại thay vì rời trang, qua CloseWatcher (không đụng lịch sử
 * trình duyệt). Trình duyệt không có API này thì giữ nguyên như cũ; Esc vẫn do Radix xử lý.
 */
export function useCloseRequest(open: boolean, onClose: () => void) {
  const latest = useRef(onClose);
  latest.current = onClose;
  // Nơi mở có thể từ chối đóng (đang gửi): dựng lại để lần bấm Back sau vẫn tới đây.
  const [round, setRound] = useState(0);
  useEffect(() => {
    const Watcher = (window as { CloseWatcher?: CloseWatcherCtor }).CloseWatcher;
    if (!open || !Watcher) return;
    const watcher = new Watcher();
    watcher.onclose = () => {
      latest.current();
      setRound(value => value + 1);
    };
    return () => watcher.destroy();
  }, [open, round]);
}
