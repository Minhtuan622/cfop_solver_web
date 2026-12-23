import { Button } from "@/components/ui/Button";
import { RoundButton } from "@/components/ui/DesignSystem";
import { ChevronLeftIcon, ChevronRight, Pause, Play, RotateCcw, SkipEnd } from "@/components/ui/Icon";

export const PLAYBACK_SPEEDS = [0.5, 1, 2] as const;

/** Một nút đổi vòng tốc độ, thay cho thanh kéo hay hàng nút. */
export function SpeedButton({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const next = PLAYBACK_SPEEDS.find(speed => speed > value) ?? PLAYBACK_SPEEDS[0];
  return (
    <Button type="button" variant="soft" size="sm" className="tabular-nums" onClick={() => onChange(next)}>
      {label}: {value}×
    </Button>
  );
}

/** Nút phát lời giải: Về đầu, Lùi, Phát, Tiến, (Tới cuối) rồi tốc độ; cùng thứ tự và biểu tượng ở mọi trang. */
export function PlaybackButtons({
  labels,
  playing,
  atStart,
  atEnd,
  onRestart,
  onPrevious,
  onToggle,
  onNext,
  onEnd,
  speed,
  onSpeedChange,
  hideSteps = false,
}: {
  labels: { restart: string; previous: string; play: string; pause: string; next: string; end?: string; speed: string };
  playing: boolean;
  atStart: boolean;
  atEnd: boolean;
  onRestart: () => void;
  onPrevious: () => void;
  onToggle: () => void;
  onNext: () => void;
  onEnd?: () => void;
  speed: number;
  onSpeedChange: (value: number) => void;
  /** Bỏ Lùi/Tiến khi ngay dưới đã có nút Lùi/Tiếp riêng (Làm theo trên điện thoại). */
  hideSteps?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <RoundButton label={labels.restart} icon={<RotateCcw />} disabled={atStart} onClick={onRestart} />
      {hideSteps ? null : <RoundButton label={labels.previous} icon={<ChevronLeftIcon />} disabled={atStart} onClick={onPrevious} />}
      <RoundButton
        tone="primary"
        size="lg"
        label={playing ? labels.pause : labels.play}
        icon={playing ? <Pause /> : <Play />}
        aria-pressed={playing}
        // Chưa có nước nào thì không có gì để phát; đã hết lời giải thì Phát chạy lại từ đầu.
        disabled={atStart && atEnd && !playing}
        onClick={() => {
          if (atEnd && !playing) onRestart();
          onToggle();
        }}
      />
      {hideSteps ? null : <RoundButton label={labels.next} icon={<ChevronRight />} disabled={atEnd} onClick={onNext} />}
      {onEnd ? <RoundButton label={labels.end ?? labels.next} icon={<SkipEnd />} disabled={atEnd} onClick={onEnd} /> : null}
      <SpeedButton label={labels.speed} value={speed} onChange={onSpeedChange} />
    </div>
  );
}
