import { useCallback, useEffect, useState } from "react";
import { loadBldCatalog, type BldStudyCase } from "./bldCatalog";

/** Danh mục 3-Style cho Thư viện và Ôn tập: phân biệt đang tải, tải lỗi (thử lại được) và đã có. */
export function useBldCatalog() {
  const [cases, setCases] = useState<BldStudyCase[]>([]);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setStatus("loading");
    loadBldCatalog().then(
      items => {
        if (!live) return;
        setCases(items);
        setStatus("ready");
      },
      () => live && setStatus("error")
    );
    return () => {
      live = false;
    };
  }, [attempt]);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  return { cases, loading: status === "loading", failed: status === "error", retry };
}
