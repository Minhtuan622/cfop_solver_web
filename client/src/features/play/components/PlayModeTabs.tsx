import { MenuSelect } from "@/components/ui/MenuSelect";
import { useLanguage } from "@/contexts/LanguageContext";
import type { PlayMode } from "../lib/playTypes";

export function PlayModeTabs({
  mode,
  onChange,
}: {
  mode: PlayMode;
  onChange: (mode: PlayMode) => void;
}) {
  const { t } = useLanguage();
  return (
    <MenuSelect<PlayMode>
      id="play-mode-menu"
      label={t("play.modeLabel")}
      value={mode}
      onChange={onChange}
      options={[
        { value: "free", label: t("play.modeFree") },
        { value: "race", label: t("play.modeRace") },
        { value: "patterns", label: t("play.modePatterns") },
      ]}
    />
  );
}
