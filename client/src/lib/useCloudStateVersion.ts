import { useEffect, useState } from "react";
import { CFOP_CLOUD_SYNC_EVENT } from "./cloudSyncSignal";

/**
 * Tăng mỗi khi dữ liệu máy đổi vì đồng bộ (vừa đăng nhập kéo dữ liệu cloud về, hoặc trang khác
 * vừa ghi). Trang đọc localStorage một lần khi mở dùng số này để đọc lại, khỏi phải tải lại trang.
 */
export function useCloudStateVersion() {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion(current => current + 1);
    window.addEventListener(CFOP_CLOUD_SYNC_EVENT, bump);
    return () => window.removeEventListener(CFOP_CLOUD_SYNC_EVENT, bump);
  }, []);
  return version;
}
