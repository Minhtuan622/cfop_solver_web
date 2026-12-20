import { createContext, useContext, type ReactNode } from "react";

/**
 * Ô chọn bộ công thức của trang Thư viện công thức. Bảng nào nằm trong trang này thì đặt ô chọn lên
 * đầu thẻ thay cho tiêu đề và luôn mở, để mọi bảng của các event (vốn dùng chung CatalogExplorer)
 * không phải truyền thêm prop.
 */
const CatalogPageContext = createContext<ReactNode>(null);

export const CatalogPagePickerProvider = CatalogPageContext.Provider;

export function useCatalogPagePicker(): ReactNode {
  return useContext(CatalogPageContext);
}
