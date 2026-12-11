import { useCallback, useEffect, useState } from "react";
import { CFOP_CLOUD_SYNC_EVENT } from "@/lib/cloudSyncSignal";
import {
  readCustomAlgorithms,
  setCustomAlgorithm,
  writeCustomAlgorithms,
  type CfopCustomAlgorithms,
} from "./cfopCustomAlgorithms";

/** Công thức riêng của người dùng, đọc từ localStorage và đọc lại khi đồng bộ cloud ghi đè. */
export function useCfopCustomAlgorithms() {
  const [custom, setCustom] = useState<CfopCustomAlgorithms>(() => readCustomAlgorithms());
  useEffect(() => {
    const reload = () => setCustom(readCustomAlgorithms());
    window.addEventListener(CFOP_CLOUD_SYNC_EVENT, reload);
    return () => window.removeEventListener(CFOP_CLOUD_SYNC_EVENT, reload);
  }, []);
  /** `algorithm` rỗng nghĩa là về công thức mặc định. */
  const setAlgorithm = useCallback((caseId: string, algorithm: string) => {
    setCustom(current => {
      const next = setCustomAlgorithm(current, caseId, algorithm);
      writeCustomAlgorithms(next);
      return next;
    });
  }, []);
  return { custom, setAlgorithm };
}
