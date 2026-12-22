import { useEffect, useRef } from "react";
import { CFOP_CLOUD_APPLIED_EVENT } from "./cloudSyncSignal";

/**
 * Gọi `reload` khi tiến độ trên máy bị đổi từ bên ngoài trang: vừa đồng bộ từ tài khoản về, hoặc tab khác vừa ghi.
 * Trang giữ tiến độ trong state phải đọc lại, nếu không lần chấm sau sẽ ghi bản cũ đè lên bản mới.
 */
export function useStoredStudyReload(reload: () => void) {
  const latest = useRef(reload);
  latest.current = reload;
  useEffect(() => {
    const run = () => latest.current();
    window.addEventListener(CFOP_CLOUD_APPLIED_EVENT, run);
    window.addEventListener("storage", run);
    return () => {
      window.removeEventListener(CFOP_CLOUD_APPLIED_EVENT, run);
      window.removeEventListener("storage", run);
    };
  }, []);
}
