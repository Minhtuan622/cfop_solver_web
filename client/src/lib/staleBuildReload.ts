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
};

export function installStaleBuildReload(target: ReloadTarget = window, now: () => number = Date.now): () => void {
  const onPreloadError = (event: Event) => {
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
