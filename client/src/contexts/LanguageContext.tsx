import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { loadLanguage, translate, type Language, type WordParams } from "@/lib/i18n";

export type { Language };

type LanguageValue = {
  language: Language;
  vi: boolean;
  setLanguage: (value: Language) => void;
  t: (key: string, params?: WordParams) => string;
};

const Context = createContext<LanguageValue>({
  language: "vi",
  vi: true,
  setLanguage: () => undefined,
  t: (key, params) => translate("vi", key, params),
});

const STORAGE_KEY = "cfop-language";

/**
 * Ngôn ngữ lúc mở app: lựa chọn đã lưu, nếu chưa chọn thì theo trình duyệt (tiếng Việt khi trình duyệt
 * để tiếng Việt, còn lại tiếng Anh). Bộ test giữ tiếng Việt vì các bài test viết theo chữ tiếng Việt.
 */
export function initialLanguage(
  stored: string | null = localStorage.getItem(STORAGE_KEY),
  browserLanguage: string = typeof navigator === "undefined" ? "" : navigator.language ?? "",
  testMode: boolean = import.meta.env.MODE === "test",
): Language {
  if (stored === "vi" || stored === "en") return stored;
  if (testMode) return "vi";
  return /^vi\b/i.test(browserLanguage) ? "vi" : "en";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(initialLanguage);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<LanguageValue>(
    () => ({
      language,
      vi: language === "vi",
      setLanguage: (next: Language) => {
        localStorage.setItem(STORAGE_KEY, next);
        // Mất mạng khi chưa lưu sẵn bảng chữ kia thì giữ nguyên, lần mở sau đã chọn đúng.
        void loadLanguage(next).then(() => setLanguageState(next), () => undefined);
      },
      t: (key: string, params?: WordParams) => translate(language, key, params),
    }),
    [language],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useLanguage() {
  return useContext(Context);
}

export function simplePhase(name: string, language: Language) {
  if (name.startsWith("xxxxcross_")) {
    return "XXXXCross · Full F2L";
  }
  if (name.startsWith("xxxcross_")) {
    return "XXXCross · 3 F2L";
  }
  if (name.startsWith("xxcross_")) {
    return "XXCross · 2 F2L";
  }
  if (name.startsWith("xcross_")) {
    return "XCross · 1 F2L";
  }
  const values: Record<string, [string, string]> = {
    cross: ["Cross", "Cross"],
    f2l_FR: ["F2L 1", "F2L 1"], f2l_FL: ["F2L 2", "F2L 2"],
    f2l_BL: ["F2L 3", "F2L 3"], f2l_BR: ["F2L 4", "F2L 4"],
    oll: ["OLL", "OLL"], pll: ["PLL", "PLL"],
    zbll: ["ZBLL", "ZBLL"],
    "1lll": ["1LLL", "1LLL"],
  };
  return values[name]?.[language === "vi" ? 0 : 1] ?? name;
}
