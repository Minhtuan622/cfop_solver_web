import { useLanguage } from "@/contexts/LanguageContext";

/** Công thức bộ Sarah dùng ký hiệu riêng, hiện ở mọi nơi có công thức đó. */
export function SkewbNotationNote() {
  const { t } = useLanguage();
  return <p className="text-sm text-muted-foreground">{t("skewb.notation")}</p>;
}
