import { useMediaQuery } from "@/lib/useMediaQuery";

/** Khớp với biến thể `desk:` trong index.css: máy tính dùng chuột, màn từ 1024px. */
export const DESK_QUERY = "(min-width: 64rem) and (pointer: fine)";

/** Trên máy tính mỗi trang phải vừa một màn hình; trang dài dùng cờ này để đổi sang bố cục chia mục. */
export function useDesk() {
  return useMediaQuery(DESK_QUERY);
}
