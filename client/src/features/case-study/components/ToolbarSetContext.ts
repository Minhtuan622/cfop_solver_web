import { createContext } from "react";
import type { ViewGroup } from "@/components/common/ViewPicker";

/**
 * Điện thoại: thanh Thư viện đã có nút Tùy chọn, nên lane gửi lựa chọn "bộ công thức" lên đó
 * thay vì vẽ thêm một nút thứ hai ngay bên dưới.
 */
export const ToolbarSetContext = createContext<
  ((group: ViewGroup | null) => void) | null
>(null);
