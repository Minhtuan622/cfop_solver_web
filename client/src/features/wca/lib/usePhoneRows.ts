import { useState } from "react";
import { useMediaQuery } from "@/features/play/lib/useMediaQuery";

export const PHONE_ROW_LIMIT = 20;

/** Điện thoại: chỉ hiện 20 dòng đầu của bảng dài, bấm "Xem thêm" mới hiện hết. */
export function usePhoneRows<T>(rows: readonly T[]) {
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px)");
  const [expanded, setExpanded] = useState(false);
  const capped = phone && !expanded && rows.length > PHONE_ROW_LIMIT;
  return {
    visible: capped ? rows.slice(0, PHONE_ROW_LIMIT) : rows,
    hidden: capped ? rows.length - PHONE_ROW_LIMIT : 0,
    showAll: () => setExpanded(true),
  };
}
