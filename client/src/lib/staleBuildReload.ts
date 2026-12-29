/**
 * Sau mỗi lần deploy, tên các chunk đổi theo hash. Tab mở từ trước vẫn giữ bản cũ, nên lần đầu chuyển
 * sang trang chưa tải sẽ gặp 404 và rơi vào màn "Đã có lỗi". Khi Vite báo không tải được chunk, tải lại
 * trang một lần để lấy bản mới. Nếu vừa tải lại mà vẫn lỗi thì để lỗi đi tiếp tới ErrorBoundary,
 * tránh vòng lặp tải lại.
 */
export const STALE_BUILD_RELOAD_KEY = "cfop-stale-build-reload";
const RETRY_WINDOW_MS = 30_000;

type ReloadTarget = Pick<Window, "addEventListener" | "removeEventListener" | "sessionStorage"> & {
  location: Pick<Location, "reload">;
  document?: Pick<Document, "body">;
  navigator?: Pick<Navigator, "onLine">;
};

/** Lỗi do không tải được một phần mã của web (mạng rớt, bản mới vừa lên), khác với lỗi khi vẽ trang. */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /dynamically imported module|importing a module script failed|unable to preload css/i.test(message);
}

export function installStaleBuildReload(target: ReloadTarget = window, now: () => number = Date.now): () => void {
  const onPreloadError = (event: Event) => {
    // Đang bấm giờ mà tải lại là mất lượt; mất mạng thì tải lại cũng không có bản mới.
    if (target.document?.body.dataset.timerFocus === "true" || target.navigator?.onLine === false) return;
    let last = 0;
    try {
      last = Number(target.sessionStorage.getItem(STALE_BUILD_RELOAD_KEY) ?? 0) || 0;
    } catch {
      return;
    }
    if (now() - last < RETRY_WINDOW_MS) return;
    try {
      target.sessionStorage.setItem(STALE_BUILD_RELOAD_KEY, String(now()));
    } catch {
      return;
    }
    event.preventDefault();
    target.location.reload();
  };
  target.addEventListener("vite:preloadError", onPreloadError);
  return () => target.removeEventListener("vite:preloadError", onPreloadError);
}
