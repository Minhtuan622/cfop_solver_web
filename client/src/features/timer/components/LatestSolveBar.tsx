import { useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Trash2 } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveResult, type SolveHistoryEntry, type SolvePenalty } from "@/lib/solveHistory";
import { swipeAction } from "@/lib/touchFeedback";
import { cn } from "@/lib/utils";

/**
 * Thanh kết quả của lượt vừa giải: nút +2 / DNF / xoá, và trên cảm ứng có thể vuốt ngang
 * (phải = +2, trái = DNF). Gắn lại đúng phạt đang có thì trở về không phạt.
 */
export function LatestSolveBar({
  entry,
  onPenalty,
  onRemove,
}: {
  entry: SolveHistoryEntry;
  onPenalty: (penalty: SolvePenalty) => void;
  onRemove: () => void;
}) {
  const { t } = useLanguage();
  const start = useRef<{ x: number; y: number } | null>(null);
  const [offset, setOffset] = useState(0);
  const toggle = (penalty: Exclude<SolvePenalty, "none">) => onPenalty(entry.penalty === penalty ? "none" : penalty);

  const onDown = (event: PointerEvent) => {
    start.current = { x: event.clientX, y: event.clientY };
  };
  const onMove = (event: PointerEvent) => {
    if (!start.current) return;
    const dx = event.clientX - start.current.x;
    const dy = event.clientY - start.current.y;
    setOffset(Math.abs(dx) > Math.abs(dy) * 2 ? Math.max(-96, Math.min(96, dx)) : 0);
  };
  const onUp = (event: PointerEvent) => {
    const origin = start.current;
    start.current = null;
    setOffset(0);
    if (!origin) return;
    const action = swipeAction(event.clientX - origin.x, event.clientY - origin.y);
    if (action === "plusTwo") toggle("+2");
    if (action === "dnf") toggle("DNF");
  };

  return (
    <div
      className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-panel bg-surface-2 px-4 py-3 touch-pan-y"
      data-testid="latest-solve-bar"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => {
        start.current = null;
        setOffset(0);
      }}
      style={{ transform: offset ? `translateX(${offset}px)` : undefined }}
    >
      <div className="min-w-0">
        <p className="m-0 text-xs text-muted">{t("timer.latest.label")}</p>
        <p className="m-0 text-2xl font-semibold tabular-nums text-ink">{formatSolveResult(entry)}</p>
        <p className="m-0 mt-1 hidden text-xs text-muted coarse:block">{t("timer.latest.swipeHint")}</p>
      </div>
      <div className="flex items-center gap-2">
        {(["+2", "DNF"] as const).map(penalty => (
          <Button
            key={penalty}
            variant={entry.penalty === penalty ? "primary" : "secondary"}
            size="md"
            type="button"
            aria-pressed={entry.penalty === penalty}
            className={cn("min-w-14")}
            onClick={() => toggle(penalty)}
          >
            {penalty}
          </Button>
        ))}
        <Button variant="secondary" size="md" type="button" aria-label={t("timer.latest.remove")} onClick={onRemove}>
          <Trash2 className="text-lg" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
