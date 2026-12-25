import { createContext } from "react";

/** Có giá trị khi trang cho chọn trường hợp ngay từ thẻ luyện. */
export const OpenCasePickerContext = createContext<(() => void) | null>(null);

/** Có giá trị khi danh mục đang nằm trong bảng chọn: bấm một trường hợp là luyện luôn. */
export const PickingCaseContext = createContext<(() => void) | null>(null);

/** Đặt `current` thành true ngay trước khi mở một bộ để bảng chọn của bộ đó tự bật. */
export const AutoPickContext = createContext<{ current: boolean }>({ current: false });
