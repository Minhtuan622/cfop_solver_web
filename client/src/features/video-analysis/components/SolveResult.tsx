import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveTime } from "@/lib/solveHistory";
import { isFlagged } from "../lib/flaggedMoves";
import type { ManualSession } from "../lib/manualSession";
import { isRotationMove } from "../lib/videoMetrics";
import { VideoMetricsPanel } from "./VideoMetricsPanel";
import type { MoveGroup } from "../lib/phaseGroups";

type Props = {
  session: ManualSession;
  sourceKey: string | null;
  canReview: boolean;
  groups: MoveGroup[];
  /** Số thứ tự (từ 1) của nước đang chọn, 0 hoặc null nếu không có. */
  selected: number | null;
  flaggedCount: number;
  onSelect: (index: number) => void;
  onNextFlagged: () => void;
};

/** Trạng thái kết quả: chỉ số theo notation đang xem, lời giải chia theo giai đoạn và nhắc các nước chưa chắc. */
export function SolveResult({ session, sourceKey, canReview, groups, selected, flaggedCount, onSelect, onNextFlagged }: Props) {
  const { t } = useLanguage();
  return (
    <div className="space-y-4" data-testid="video-result">
      <VideoMetricsPanel session={session} sourceKey={sourceKey} canReview={canReview} onSelect={onSelect} />
      {flaggedCount ? (
        <div className="flex flex-wrap items-center gap-2 rounded-card border-l-2 border-warning bg-surface-2 px-3 py-2">
          <p className="text-sm">{t("video.result.flagged", { count: flaggedCount })}</p>
          <Button type="button" size="xs" variant="soft" onClick={onNextFlagged} data-testid="video-next-flagged">
            {t("video.nextFlagged", { count: flaggedCount })}
          </Button>
        </div>
      ) : null}
      {groups.some(group => group.phase) ? <p className="text-xs text-muted">{t("video.metrics.phaseDraft")}</p> : null}
      <ol className="space-y-3" data-testid="video-move-list">
        {groups.map(group => (
          <li key={group.phase ?? "all"} className="space-y-1.5">
            <p className="flex items-baseline gap-2 text-sm font-semibold">
              {group.phase ?? t("video.result.all")}
              {group.elapsedMs !== null ? <span className="text-xs font-normal tabular-nums text-muted">{formatSolveTime(group.elapsedMs)} · {group.moves.length} ETM</span> : null}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {group.moves.map(({ move, index }) => (
                <button
                  key={index}
                  type="button"
                  data-flagged={isFlagged(move) || undefined}
                  data-rotation={isRotationMove(move.move) || undefined}
                  aria-label={t(isRotationMove(move.move) ? "video.metrics.seekRotation" : "video.metrics.seekMove", { move: move.move, time: formatSolveTime(move.endMs) })}
                  aria-current={selected === index + 1 ? "step" : undefined}
                  onClick={() => onSelect(index)}
                  className={`min-h-11 min-w-11 rounded-field px-2.5 py-1.5 text-sm font-medium tabular-nums transition-colors hover:bg-surface-3 ${selected === index + 1 ? "bg-surface-3" : "bg-surface-2"} ${isFlagged(move) ? "border-b-2 border-warning" : ""}`}
                >
                  {move.move}{isRotationMove(move.move) ? <span aria-hidden="true" className="ml-1 text-xs text-muted">↻</span> : null}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
