import { useCallback, useEffect, useRef, useState } from "react";
import { CFOP_CLOUD_SYNC_EVENT } from "@/lib/cloudSyncSignal";
import {
  CUSTOM_ALGORITHMS_STORE,
  mergeCustomAlgorithms,
  readCustomAlgorithms,
  setCustomAlgorithm,
  writeCustomAlgorithms,
  type CfopCustomAlgorithms,
} from "./cfopCustomAlgorithms";

/**
 * Công thức riêng của người dùng, đọc từ localStorage và đọc lại khi đồng bộ cloud hoặc tab khác ghi.
 * Khi lưu thì gộp với bản đang có trong localStorage (case nào mới hơn thì giữ), để hai tab cùng mở
 * không ghi đè công thức riêng của nhau.
 */
export function useCfopCustomAlgorithms() {
  const [custom, setCustom] = useState<CfopCustomAlgorithms>(() => readCustomAlgorithms());
  const current = useRef(custom);
  current.current = custom;
  useEffect(() => {
    // Sự kiện này báo cả khi chấm điểm một case. Công thức không đổi thì giữ nguyên đối tượng cũ,
    // nếu không cả danh mục bị dựng lại và thông báo có nút Hoàn tác vừa hiện đã đóng.
    const reload = () => setCustom(held => {
      const next = readCustomAlgorithms();
      return JSON.stringify(next) === JSON.stringify(held) ? held : next;
    });
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === CUSTOM_ALGORITHMS_STORE) reload();
    };
    window.addEventListener(CFOP_CLOUD_SYNC_EVENT, reload);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(CFOP_CLOUD_SYNC_EVENT, reload);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  /** `algorithm` rỗng nghĩa là về công thức mặc định. */
  const setAlgorithm = useCallback((caseId: string, algorithm: string) => {
    // Gộp bản tab này đang giữ với bản trong localStorage (tab khác có thể vừa ghi), case nào mới hơn thì giữ.
    const latest = mergeCustomAlgorithms(current.current, readCustomAlgorithms(), false) ?? {};
    const next = setCustomAlgorithm(latest, caseId, algorithm, Math.max(Date.now(), (latest[caseId]?.updatedAt ?? 0) + 1));
    writeCustomAlgorithms(next);
    current.current = next;
    setCustom(next);
  }, []);
  return { custom, setAlgorithm };
}
