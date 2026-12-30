import { useCallback, useSyncExternalStore } from "react";

/**
 * Mốc bề ngang trong code viết bằng px cho dễ đọc, còn CSS (Tailwind) dùng rem. Đổi sang rem để hai bên cùng chuyển bố cục
 * khi người dùng tăng cỡ chữ mặc định của trình duyệt, thay vì thanh điều hướng máy tính nằm trên trang kiểu điện thoại.
 */
export const widthsInRem = (query: string) =>
  query.replace(/\((min|max)-width: (\d+)px\)/g, (_, side: string, px: string) => `(${side}-width: ${Number(px) / 16}rem)`);

/** Theo dõi một media query. Trả về `fallback` khi chạy ngoài trình duyệt hoặc thiếu matchMedia. */
export function useMediaQuery(query: string, fallback = false) {
  const subscribe = useCallback(
    (callback: () => void) => {
      if (typeof window === "undefined" || !window.matchMedia) return () => undefined;
      const media = window.matchMedia(widthsInRem(query));
      media.addEventListener("change", callback);
      return () => media.removeEventListener("change", callback);
    },
    [query]
  );
  return useSyncExternalStore(
    subscribe,
    () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(widthsInRem(query)).matches : fallback),
    () => fallback
  );
}

/** Điện thoại đứng, hoặc điện thoại xoay ngang. */
export const PHONE_QUERY = "(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)";

/** Thẻ luyện xếp một cột (điện thoại, máy tính bảng dọc): đồng hồ phải nằm trên phần công thức. */
export const STACKED_STUDY_QUERY = "(max-width: 1023px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)";
