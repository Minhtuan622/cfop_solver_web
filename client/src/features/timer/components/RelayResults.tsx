import { useState } from "react";
import { ScrambleMoves } from "@/components/common/ScrambleMoves";
import { Button } from "@/components/ui/Button";
import { Trash2 } from "@/components/ui/Icon";
import { EmptyState } from "@/components/ui/StudioFeedback";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatTime, localeOf } from "@/lib/locale";
import { formatSolveTime } from "@/lib/solveHistory";
import { timerEventLabel } from "@/lib/timerEvents";
import { cn } from "@/lib/utils";
import { relaySet, relayTime, type RelayId, type RelayPenalty, type RelayResult } from "../lib/relay";

export function relayResultLabel(result: RelayResult) {
  const time = relayTime(result);
  return time === null ? "DNF" : `${formatSolveTime(time).replace(/^00:/, "")}${result.penalty === "+2" ? "+" : ""}`;
}

/** Nút phạt và xoá của một lượt relay. */
export function RelayActions({
  result,
  onPenalty,
  onDelete,
  compact = false,
}: {
  /** Trong danh sách: nút xoá chỉ còn biểu tượng để mỗi lượt gọn một hàng. */
  compact?: boolean;
  result: RelayResult;
  onPenalty: (result: RelayResult, penalty: Exclude<RelayPenalty, "none">) => void;
  onDelete: (result: RelayResult) => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-1.5">
      {(["+2", "DNF"] as const).map(penalty => (
        <Button
          key={penalty}
          type="button"
          size="sm"
          variant={result.penalty === penalty ? "primary" : "soft"}
          aria-pressed={result.penalty === penalty}
          onClick={() => onPenalty(result, penalty)}
        >
          {penalty}
        </Button>
      ))}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="text-danger"
        aria-label={t("timer.last.delete")}
        onClick={() => onDelete(result)}
      >
        {compact ? <Trash2 aria-hidden="true" /> : t("timer.last.delete")}
      </Button>
    </div>
  );
}

/** Các lượt của bộ đang chọn; chạm vào thời gian để xem lại scramble từng khối. */
export function RelayResultList({
  relayId,
  results,
  onPenalty,
  onDelete,
}: {
  relayId: RelayId;
  results: readonly RelayResult[];
  onPenalty: (result: RelayResult, penalty: Exclude<RelayPenalty, "none">) => void;
  onDelete: (result: RelayResult) => void;
}) {
  const { language, t } = useLanguage();
  const [openId, setOpenId] = useState<string | null>(null);
  const set = relaySet(relayId);
  return (
    <div className="flex flex-col gap-2 px-2 pb-2">
      <p className="m-0 px-1 text-xs text-muted">{t("timer.relay.note")}</p>
      {results.length === 0 ? (
        <EmptyState title={t("timer.relay.empty", { set: set.label || t("timer.relay.custom") })} />
      ) : (
        <ol className="m-0 flex list-none flex-col gap-1 p-0">
          {results.map(result => (
            <li key={result.id} className="rounded-panel bg-surface-2 px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  aria-expanded={openId === result.id}
                  onClick={() => setOpenId(openId === result.id ? null : result.id)}
                  className="flex min-h-11 min-w-0 flex-col justify-center rounded-panel text-left"
                >
                  <strong className={cn("font-display text-xl tabular-nums", result.penalty === "DNF" ? "text-danger" : "text-ink")}>
                    {relayResultLabel(result)}
                  </strong>
                  <small className="text-xs text-muted">
                    {formatTime(result.createdAt, localeOf(language), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                  </small>
                </button>
                <RelayActions compact result={result} onPenalty={onPenalty} onDelete={onDelete} />
              </div>
              {openId === result.id ? (
                <dl className="m-0 mt-2 flex flex-col gap-2">
                  {set.events.map((eventId, index) => (
                    <div key={eventId}>
                      <dt className="text-xs font-semibold text-muted">{timerEventLabel(eventId, language)}</dt>
                      <dd className="m-0 break-words font-mono text-sm text-ink">
                        {result.scrambles[index] ? <ScrambleMoves scramble={result.scrambles[index]} /> : "—"}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
