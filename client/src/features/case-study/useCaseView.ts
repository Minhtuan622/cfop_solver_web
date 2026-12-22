import { useCallback, useState } from "react";
import { readStoredValue, writeStoredValue } from "@/lib/browserStorage";

export type CaseView = "2d" | "3d";
const KEY = "cfop-study-view-v1";

/** Kiểu xem case (2D hoặc 3D), nhớ lại cho lần ôn sau. */
export function useCaseView() {
  const [view, setView] = useState<CaseView>(() => (readStoredValue(KEY) === "3d" ? "3d" : "2d"));
  const change = useCallback((next: CaseView) => {
    setView(next);
    writeStoredValue(KEY, next);
  }, []);
  return [view, change] as const;
}
