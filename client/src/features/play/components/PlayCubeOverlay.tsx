import { formatSolveTime } from "@/lib/solveHistory";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import type { PlayMode, RaceStatus } from "../lib/playTypes";

export function PlayCubeOverlay({
  mode,
  status,
  elapsedMs,
  inspectionLeft,
}: {
  mode: PlayMode;
  status: RaceStatus;
  elapsedMs: number;
  inspectionLeft: number;
}) {
  const { t } = useLanguage();
  const touch = useMediaQuery("(pointer: coarse)");
  return (
    <div
      className="pointer-events-none absolute inset-0 grid place-items-center"
      aria-live="polite"
    >
      {mode === "race" && status === "solving" ? (
        <p className="rounded-full bg-canvas/90 px-6 py-3 font-mono text-5xl font-bold tabular-nums text-ink sm:text-6xl">
          {formatSolveTime(elapsedMs)}
        </p>
      ) : null}
      {mode === "race" && status === "inspection" ? (
        <p
          className={cn(
            "rounded-full bg-canvas/90 px-6 py-3 font-mono text-6xl font-bold tabular-nums",
            inspectionLeft <= 3 ? "text-danger" : "text-ink"
          )}
        >
          {Math.ceil(inspectionLeft)}
        </p>
      ) : null}
      {/* Dòng gợi ý nằm sát đáy để không che khối. Điện thoại: lúc chưa chạy, nút Scramble & bắt đầu ngay dưới đã đủ. */}
      {mode === "race" && (status === "armed" || status === "idle") ? (
        <p className={cn("mb-3 max-w-xs self-end rounded-full bg-canvas/90 px-5 py-2 text-center text-sm font-semibold text-ink", status === "idle" && "max-sm:hidden")}>
          {status === "armed" ? t("play.readyHint") : t(touch ? "play.startHintTouch" : "play.startHint")}
        </p>
      ) : null}
    </div>
  );
}
