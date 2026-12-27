import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Pause, Play, SkipEnd, SkipStart } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { COMMON_FPS } from "../lib/detectFps";

export const PLAYBACK_SPEEDS = [0.25, 0.5, 1, 2] as const;
export const FPS_CHOICES = COMMON_FPS;

/** Thanh điều khiển dùng chung cho video cục bộ và YouTube: phát/dừng, bước khung hình, tốc độ, fps. */
export function PlayerControls({
  playing,
  onToggle,
  onStep,
  speed,
  onSpeed,
  fps,
  onFpsChange,
}: {
  playing: boolean;
  onToggle: () => void;
  onStep: (direction: 1 | -1) => void;
  speed: number;
  onSpeed: (speed: number) => void;
  fps: number;
  onFpsChange: (fps: number) => void;
}) {
  const { t } = useLanguage();
  return (
      <div className="flex flex-wrap items-center gap-2" data-testid="video-playback-controls">
        <Button type="button" variant="soft" size="sm" className="min-h-11 min-w-11" aria-label={t("video.stepBack")} onClick={() => onStep(-1)}>
          <SkipStart className="h-4 w-4" aria-hidden />
        </Button>
        <Button type="button" variant="primary" size="sm" className="min-h-11 min-w-11" aria-label={t("video.playPause")} aria-pressed={playing} onClick={onToggle}>
          {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
        </Button>
        <Button type="button" variant="soft" size="sm" className="min-h-11 min-w-11" aria-label={t("video.stepForward")} onClick={() => onStep(1)}>
          <SkipEnd className="h-4 w-4" aria-hidden />
        </Button>
        <div role="group" aria-label={t("video.speed")} className="flex flex-wrap gap-1">
          {PLAYBACK_SPEEDS.map(value => (
            <Button
              key={value}
              type="button"
              size="xs"
              className="min-h-11 min-w-11"
              variant={speed === value ? "selected" : "soft"}
              aria-pressed={speed === value}
              onClick={() => onSpeed(value)}
            >
              {value}×
            </Button>
          ))}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-xs text-muted">{t("video.fps")}</span>
          <Select aria-label={t("video.fps")} value={String(fps)}
            onChange={event => onFpsChange(Number(event.target.value))}
            className="min-w-24 max-w-full" buttonClassName="min-h-11 min-w-11">
            {FPS_CHOICES.map(value => <option key={value} value={String(value)}>{value} fps</option>)}
          </Select>
        </div>
        <p className="m-0 w-full text-xs text-muted">{t("video.stepHint")}</p>
      </div>
  );
}
