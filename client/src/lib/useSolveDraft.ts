import { useCallback, useState } from "react";
import { loadSolveDraft, saveSolveDraft, type SolveDraft } from "./solveDraft";

/** `key` null khi chưa biết lượt thuộc ai, ngày hay vòng nào. */
export function useSolveDraft(key: string | null) {
  const [drafts, setDrafts] = useState<Record<string, SolveDraft | null>>({});
  const draft = key === null ? null : key in drafts ? drafts[key] : loadSolveDraft(key);
  const setDraft = useCallback(
    (next: SolveDraft | null, forKey: string | null = key) => {
      if (forKey === null) return;
      saveSolveDraft(forKey, next);
      setDrafts(current => ({ ...current, [forKey]: next }));
    },
    [key]
  );
  return [draft, setDraft] as const;
}
