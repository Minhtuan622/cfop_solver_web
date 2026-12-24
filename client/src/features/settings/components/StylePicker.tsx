import { Check } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import { UI_STYLES, applyUiStyleFonts } from "@/lib/uiStyle";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

/**
 * Chọn phong cách giao diện. Mỗi ô tự mang data-style nên vẽ bằng đúng màu, góc bo và font của phong cách đó,
 * không phải bảng màu chép tay.
 */
export function StylePicker({ onPick }: { onPick?: () => void }) {
  const { t } = useLanguage();
  const { style, setStyle, resolved } = useTheme();

  useEffect(() => {
    for (const id of UI_STYLES) applyUiStyleFonts(id);
  }, []);

  return (
    <div role="radiogroup" aria-label={t("settings.style")} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {UI_STYLES.map(id => {
        const active = id === style;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              setStyle(id);
              onPick?.();
            }}
            className={cn(
              "flex flex-col gap-2 rounded-panel p-2 text-left text-sm transition-colors focus-visible:ring-4 focus-visible:ring-primary/20",
              active ? "bg-primary-soft font-semibold text-primary" : "bg-surface-2 text-ink hover:bg-surface-3"
            )}
          >
            <span data-style={id} data-theme={resolved} aria-hidden="true" className="cfop-deco-canvas flex flex-col gap-2 rounded-field bg-canvas p-2 font-sans text-ink">
              <span className="cfop-deco-card flex items-center justify-between gap-2 rounded-field bg-surface px-2 py-1.5">
                <span className="font-display text-lg font-bold leading-none tabular-nums">12.84</span>
                <span className="size-3 shrink-0 rounded-full bg-primary" />
              </span>
              <span className="cfop-deco-row flex gap-1.5">
                <span className="cfop-deco-button h-4 flex-1 rounded-md bg-primary" />
                <span className="cfop-deco-button h-4 flex-1 rounded-md bg-surface-2" />
                <span className="cfop-deco-button h-4 flex-1 rounded-md bg-accent" />
              </span>
            </span>
            <span className="flex items-center gap-1.5 px-1">
              <span className="min-w-0 flex-1 truncate">{t(`settings.style.${id}`)}</span>
              {active ? <Check className="shrink-0 text-base" aria-hidden="true" /> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
