import { Button } from "@/components/ui/Button";
import { Pause, Play, SkipEnd, SkipStart } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { useLanguage } from "@/contexts/LanguageContext";

export const PLAYBACK_SPEEDS = [0.25, 0.5, 1, 2] as const;
export const FPS_CHOICES = [30, 60] as const;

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
        <Button type="button" variant="primary" size="sm" className="min-h-11 min-w-11" aria-label={t("video.playPause")} onClick={onToggle}>
          {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
        </Button>
        <Button type="button" variant="soft" size="sm" className="min-h-11 min-w-11" aria-label={t("video.stepForward")} onClick={() => onStep(1)}>
          <SkipEnd className="h-4 w-4" aria-hidden />
        </Button>
        <div role="group" aria-label={t("video.speed")} className="flex flex-wrap gap-1 max-sm:hidden short:hidden">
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
        <div role="group" aria-label={t("video.fps")} className="flex flex-wrap items-center gap-1 max-sm:hidden short:hidden">
          {FPS_CHOICES.map(value => (
            <Button
              key={value}
              type="button"
              size="xs"
              className="min-h-11 min-w-11"
              variant={fps === value ? "selected" : "soft"}
              aria-pressed={fps === value}
              onClick={() => onFpsChange(value)}
            >
              {value} fps
            </Button>
          ))}
        </div>
        {/* Màn hẹp hoặc thấp: gộp tốc độ và fps thành hai ô chọn hiện giá trị đang dùng, đỡ chiếm hàng. */}
        <div className="hidden gap-1 max-sm:flex short:flex">
          <Select aria-label={t("video.speed")} value={String(speed)} onChange={event => onSpeed(Number(event.target.value))} buttonClassName="min-h-11">
            {PLAYBACK_SPEEDS.map(value => <option key={value} value={value}>{value}×</option>)}
          </Select>
          <Select aria-label={t("video.fps")} value={String(fps)} onChange={event => onFpsChange(Number(event.target.value))} buttonClassName="min-h-11">
            {FPS_CHOICES.map(value => <option key={value} value={value}>{value} fps</option>)}
          </Select>
        </div>
      </div>
  );
}
