import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveTime } from "@/lib/solveHistory";
import { isFlagged } from "../lib/flaggedMoves";
import type { MoveGroup } from "../lib/phaseGroups";

type Props = {
  timeMs: number;
  moveCount: number;
  groups: MoveGroup[];
  /** Số thứ tự (từ 1) của nước đang chọn, 0 hoặc null nếu không có. */
  selected: number | null;
  flaggedCount: number;
  onSelect: (index: number) => void;
  onNextFlagged: () => void;
};

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex-1 rounded-card bg-surface-2 px-4 py-3 text-center">
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}

/** Trạng thái kết quả: ba con số chính, lời giải chia theo giai đoạn (bấm để tua video), và nhắc các nước chưa chắc. */
export function SolveResult({ timeMs, moveCount, groups, selected, flaggedCount, onSelect, onNextFlagged }: Props) {
  const { t } = useLanguage();
  const tps = timeMs > 0 ? (moveCount / (timeMs / 1000)).toFixed(2) : "0";
  return (
    <div className="space-y-4" data-testid="video-result">
      <div className="flex gap-3">
        <Stat label={t("video.result.time")} value={formatSolveTime(timeMs)} />
        <Stat label={t("video.result.moves")} value={String(moveCount)} />
        <Stat label={t("video.result.tps")} value={tps} />
      </div>
      {flaggedCount ? (
        <div className="flex flex-wrap items-center gap-2 rounded-card border-l-2 border-warning bg-surface-2 px-3 py-2">
          <p className="text-sm">{t("video.result.flagged", { count: flaggedCount })}</p>
          <Button type="button" size="xs" variant="soft" onClick={onNextFlagged} data-testid="video-next-flagged">
            {t("video.nextFlagged", { count: flaggedCount })}
          </Button>
        </div>
      ) : null}
      <ol className="space-y-3" data-testid="video-move-list">
        {groups.map(group => (
          <li key={group.phase ?? "all"} className="space-y-1.5">
            <p className="flex items-baseline gap-2 text-sm font-semibold">
              {group.phase ?? t("video.result.all")}
              {group.elapsedMs !== null ? <span className="text-xs font-normal tabular-nums text-muted">{formatSolveTime(group.elapsedMs)} · {group.moves.length}</span> : null}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {group.moves.map(({ move, index }) => (
                <button
                  key={index}
                  type="button"
                  data-flagged={isFlagged(move) || undefined}
                  aria-label={t("video.seek", { time: formatSolveTime(move.endMs) })}
                  onClick={() => onSelect(index)}
                  className={`min-w-10 rounded-field px-2.5 py-1.5 text-sm font-medium tabular-nums transition-colors hover:bg-surface-3 ${selected === index + 1 ? "bg-surface-3" : "bg-surface-2"} ${isFlagged(move) ? "border-b-2 border-warning" : ""}`}
                >
                  {move.move}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
