import { useState } from "react";
import { copyText } from "./copyText";

/**
 * Nút "Sao chép": chép được thì bật `copied` trong chốc lát để đổi nhãn;
 * không chép được thì mở ô cho người dùng tự chép.
 */
export function useCopy() {
  const [copied, setCopied] = useState(false);
  const copy = async (text: string, manualLabel: string) => {
    if (!(await copyText(text))) {
      window.prompt(manualLabel, text);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1_500);
  };
  return { copied, copy };
}
