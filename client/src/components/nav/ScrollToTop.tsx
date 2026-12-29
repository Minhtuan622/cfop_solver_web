import { useEffect, useRef } from "react";
import { useLocation } from "wouter";

/**
 * Mở trang mới thì lên đầu trang như app, thay vì giữ chỗ cuộn của trang trước.
 * Bấm Quay lại (popstate) thì để trình duyệt tự trả về chỗ cũ.
 */
export function ScrollToTop() {
  const [location] = useLocation();
  const path = location.split("?")[0];
  const previous = useRef(path);
  const poppedRef = useRef(false);

  useEffect(() => {
    const onPop = () => {
      poppedRef.current = true;
    };
    // Pha capture: phải biết là bấm Quay lại trước khi trang mới được dựng, kẻo vẫn bị đưa lên đầu trang.
    window.addEventListener("popstate", onPop, true);
    return () => window.removeEventListener("popstate", onPop, true);
  }, []);

  useEffect(() => {
    if (previous.current === path) return;
    previous.current = path;
    if (poppedRef.current) {
      poppedRef.current = false;
      return;
    }
    // Liên kết tới một mục trong trang (#…) thì để trang tự cuộn tới đó.
    if (window.location.hash) return;
    window.scrollTo({ top: 0, left: 0 });
    // Trên máy tính, phần nội dung cuộn trong khung riêng (xem AppShell), nên đưa khung đó lên đầu luôn.
    document.querySelector<HTMLElement>("[data-page-scroll]")?.scrollTo?.({ top: 0, left: 0 });
  }, [path]);

  return null;
}
