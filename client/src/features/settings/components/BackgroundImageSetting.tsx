import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import {
  BACKGROUND_STRENGTH_MAX,
  BACKGROUND_STRENGTH_MIN,
  BackgroundImageError,
  prepareBackgroundImage,
  setBackgroundStrength,
  setLocalBackground,
  useBackground,
  useBackgroundStrength,
} from "@/lib/backgroundImage";
import { suggestionFor, type ImagePalette } from "@/lib/imagePalette";
import { customColors } from "@/lib/themeColors";
import { EmptyState } from "@/components/ui/StudioFeedback";

const ERROR_KEYS = {
  notImage: "settings.background.errorInvalid",
  tooLarge: "settings.background.errorTooLarge",
  unreadable: "settings.background.errorUnreadable",
} as const;

function ColorDot({ color }: { color: string }) {
  return <span aria-hidden="true" className="size-4 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}

/** Gam màu nhận ra từ ảnh nền và cặp màu giao diện gợi ý theo gam đó. */
function PaletteSuggestion({ palette }: { palette: ImagePalette }) {
  const { t } = useLanguage();
  const { colors, setColors } = useTheme();
  const [selected, setSelected] = useState(0);
  useEffect(() => setSelected(0), [palette]);

  const suggestion = selected === 0 ? palette.suggestion : suggestionFor(palette.swatches, selected);
  const applied = colors.primary === suggestion.primary && colors.accent === suggestion.accent;

  const apply = () => {
    const next = customColors(suggestion.primary, suggestion.accent);
    if (!next) return;
    setColors(next);
    toast.success(t("settings.background.appliedToast"));
  };

  return (
    <div className="flex flex-col gap-3 rounded-panel bg-surface-2 p-4">
      <div>
        <p className="mb-0 text-sm font-medium text-ink">{t("settings.background.suggestion")}</p>
        <p className="mb-0 mt-0.5 text-xs leading-relaxed text-muted">
          {palette.swatches.length > 1 ? t("settings.background.paletteHelp") : t("settings.background.suggestionHelp")}
        </p>
      </div>
      {palette.swatches.length > 1 ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("settings.background.palette")}>
          {palette.swatches.map((swatch, index) => (
            <Button
              key={swatch}
              type="button"
              size="xs"
              variant={selected === index ? "selected" : "secondary"}
              aria-pressed={selected === index}
              aria-label={`${t("settings.background.palette")} ${index + 1}: ${swatch}`}
              onClick={() => setSelected(index)}
            >
              <ColorDot color={swatch} />
              <span className="font-mono">{swatch}</span>
            </Button>
          ))}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink">
        <span className="flex items-center gap-2">
          <ColorDot color={suggestion.primary} />
          {t("settings.colors.primary")}
          <span className="font-mono text-xs text-muted">{suggestion.primary}</span>
        </span>
        <span className="flex items-center gap-2">
          <ColorDot color={suggestion.accent} />
          {t("settings.colors.accent")}
          <span className="font-mono text-xs text-muted">{suggestion.accent}</span>
        </span>
      </div>
      {applied ? (
        <p className="mb-0 text-xs text-muted">{t("settings.background.applied")}</p>
      ) : (
        <div>
          <Button type="button" size="sm" variant="primary" onClick={apply}>
            {t("settings.background.apply")}
          </Button>
        </div>
      )}
    </div>
  );
}

export function BackgroundImageSetting() {
  const { t } = useLanguage();
  const background = useBackground();
  const strength = useBackgroundStrength();
  const input = useRef<HTMLInputElement>(null);
  const [working, setWorking] = useState(false);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setWorking(true);
    try {
      const prepared = await prepareBackgroundImage(file);
      await setLocalBackground(prepared.blob, prepared.palette);
    } catch (error) {
      const reason = error instanceof BackgroundImageError ? error.reason : "unreadable";
      toast.error(t(ERROR_KEYS[reason]));
    } finally {
      setWorking(false);
      if (input.current) input.current.value = "";
    }
  };

  const url = background?.url ?? null;
  const palette = background?.record.palette ?? null;

  return (
    <div className="flex flex-col gap-4">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        className="hidden"
        onChange={event => void choose(event.target.files?.[0])}
      />
      {url ? (
        <img
          src={url}
          alt={t("settings.background.preview")}
          className="aspect-video w-full max-w-sm rounded-panel object-cover"
        />
      ) : (
        <EmptyState compact title={t("settings.background.empty")} />
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={url ? "soft" : "primary"}
          loading={working}
          disabled={working || background === undefined}
          onClick={() => input.current?.click()}
        >
          {working ? t("settings.background.preparing") : url ? t("settings.background.change") : t("settings.background.choose")}
        </Button>
        {url ? (
          <Button type="button" size="sm" variant="danger" disabled={working} onClick={() => void setLocalBackground(null, null)}>
            {t("settings.background.remove")}
          </Button>
        ) : null}
      </div>
      {url ? (
        <label className="flex max-w-sm flex-col gap-2 text-sm text-ink">
          <span className="flex items-center justify-between gap-3">
            {t("settings.background.strength")}
            <strong className="tabular-nums">{strength}%</strong>
          </span>
          <input
            type="range"
            min={BACKGROUND_STRENGTH_MIN}
            max={BACKGROUND_STRENGTH_MAX}
            step={5}
            value={strength}
            onChange={event => setBackgroundStrength(Number(event.target.value))}
            aria-label={t("settings.background.strength")}
            className="h-2 w-full appearance-none rounded-full bg-surface-3 accent-primary"
          />
        </label>
      ) : null}
      {url && palette ? <PaletteSuggestion palette={palette} /> : null}
    </div>
  );
}
