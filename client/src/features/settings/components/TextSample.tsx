import { useLanguage } from "@/contexts/LanguageContext";

/** Mẫu chữ để soi phông và màu trước khi dùng: thời gian qua phút, scramble và câu tiếng Việt có dấu. */
export function TextSample() {
  const { t } = useLanguage();
  return (
    <div role="group" aria-label={t("settings.sample")} className="rounded-panel bg-canvas px-4 py-3 text-ink">
      <p className="m-0 font-display text-3xl font-bold tabular-nums text-primary">12:34.56</p>
      <p className="m-0 mt-1 font-mono text-sm wrap-anywhere">{"R U R' U' F2 D L2 B' Rw2 Uw"}</p>
      <p className="m-0 mt-1 text-sm text-muted">{t("settings.sampleText")}</p>
    </div>
  );
}
