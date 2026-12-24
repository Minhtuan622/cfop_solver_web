import { ScrambleMoves } from "@/components/common/ScrambleMoves";
import { Dices, Play } from "@/components/ui/Icon";
import { Switch } from "@/components/ui/StudioUI";
import { buttonClass } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import type { RaceStatus } from "../lib/playTypes";

export function PlayRacePanel({
  status,
  scramble,
  inspectionEnabled,
  onInspectionChange,
  busy,
  onNewScramble,
  onStart,
  onCancel,
}: {
  status: RaceStatus;
  scramble: string;
  inspectionEnabled: boolean;
  onInspectionChange: (enabled: boolean) => void;
  busy: boolean;
  onNewScramble: () => void;
  onStart: () => void;
  onCancel: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="mt-2 rounded-panel bg-surface-2 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 max-sm:flex-nowrap">
        <span className="text-xs font-semibold text-muted max-sm:hidden">
          {t("play.scramble")}
        </span>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:flex-nowrap">
          {status === "idle" ? (
            <>
              <button
                type="button"
                className={buttonClass("secondary", "sm")}
                onClick={onNewScramble}
              >
                <Dices className="text-base" aria-hidden="true" />
                <span className="max-sm:sr-only">{t("play.newScramble")}</span>
              </button>
              <button
                type="button"
                className={cn(buttonClass("primary", "sm"), "max-sm:flex-1")}
                onClick={event => {
                  event.currentTarget.blur();
                  onStart();
                }}
              >
                <Play className="text-base" aria-hidden="true" />
                {t("play.startButton")}
              </button>
            </>
          ) : (
            <button
              type="button"
              className={buttonClass("danger", "sm")}
              onClick={event => {
                event.currentTarget.blur();
                onCancel();
              }}
            >
              {status === "solving" ? t("play.stopDnf") : t("play.cancelAttempt")}
            </button>
          )}
        </div>
      </div>
      {/* Số đếm ngược trên khối không nói cho người mới biết làm gì để bắt đầu. */}
      {status === "inspection" ? (
        <p className="mb-0 mt-2 text-sm font-semibold text-ink">{t("play.inspectionHint")}</p>
      ) : null}
      <p className="mb-0 mt-2 font-mono text-sm leading-relaxed text-ink"><ScrambleMoves scramble={scramble} /></p>
      <div className="mt-2 sm:mt-3">
        <Switch
          id="play-inspection"
          checked={inspectionEnabled}
          onChange={onInspectionChange}
          disabled={busy}
          label={t("play.inspectionLabel")}
        />
      </div>
    </div>
  );
}
