import { localeOf } from "@/lib/locale";
import { toast } from "sonner";
import { useMemo } from "react";
import { Copy, Pencil, Play, Trash2, BarChart3 } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveResult, formatSolveTime, type SolveHistoryEntry, type SolvePenalty } from "@/lib/solveHistory";
import type { AveragesAt } from "../lib/averagesAt";
import { normalizeTimerEventId, timerEventLabel } from "@/lib/timerEvents";
import { cn } from "@/lib/utils";
import { recognitionOf, recognitionPeers, summarizeRecognition } from "../lib/recognitionSummary";

const PHASE_COLOR: Record<string, string> = {
  Cross: "var(--phase-cross)",
  F2L: "var(--phase-f2l)",
  OLL: "var(--phase-oll)",
  PLL: "var(--phase-pll)",
};
const phaseColor = (phase: string) => PHASE_COLOR[phase] ?? "var(--chart-3)";

/** Chi tiết một lượt giải: thời gian, scramble, thao tác và (nếu có) thời gian từng giai đoạn. */
export function HistorySolveDetail({
  item,
  onPenalty,
  onEdit,
  onDelete,
  onReplay,
  onAnalyze,
  peers = [],
  averages = null,
  behindPb = null,
}: {
  item: SolveHistoryEntry;
  onPenalty: (item: SolveHistoryEntry, penalty: Exclude<SolvePenalty, "none">) => void;
  onEdit: (item: SolveHistoryEntry) => void;
  onDelete: (item: SolveHistoryEntry) => void;
  onReplay: (item: SolveHistoryEntry) => void;
  onAnalyze: (item: SolveHistoryEntry) => void;
  /** Recent solves of the same list, newest first; used to tell what a normal pause is for this player. */
  peers?: readonly SolveHistoryEntry[];
  /** Ao5 và Ao12 kết thúc ở lượt này; null là không hiện. */
  averages?: AveragesAt | null;
  /** Kém PB đơn bao nhiêu ms, 0 là chính PB; null là không hiện. */
  behindPb?: number | null;
}) {
  const { language, t } = useLanguage();
  const when = new Date(item.createdAt).toLocaleString(localeOf(language), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const bundle = item.multiBlindScrambles;
  const phases = item.phaseSplits.filter(split => split.elapsedMs > 0);
  const phaseTotal = phases.reduce((sum, split) => sum + split.elapsedMs, 0);
  const pauseRows = useMemo(() => {
    const own = recognitionOf(item);
    return own ? summarizeRecognition(own, recognitionPeers(peers, item)) : [];
  }, [item, peers]);
  const meta = [
    item.inspectionMs ? `Inspection ${(item.inspectionMs / 1000).toFixed(1)}s` : null,
    item.moves ? t("history.moveCount", { count: item.moves }) : null,
    item.note || null,
  ].filter(Boolean);
  const penaltyButton = (penalty: Exclude<SolvePenalty, "none">, activeClass: string) => (
    <button
      type="button"
      aria-pressed={item.penalty === penalty}
      onClick={() => onPenalty(item, penalty)}
      className={cn(
        "rounded-full px-3 py-1.5 text-xs font-semibold transition focus-visible:ring-4 focus-visible:ring-primary/20 coarse:min-h-11",
        item.penalty === penalty ? activeClass : "bg-surface-2 text-ink hover:bg-surface-3"
      )}
    >
      {penalty}
    </button>
  );
  return (
    <article aria-label={t("history.detail.title")}>
      <p className="mb-0 text-xs text-muted">
        {when} · {timerEventLabel(normalizeTimerEventId(item.eventId), language)}
      </p>
      <strong
        className={cn(
          "mt-1 block text-4xl font-semibold tabular-nums tracking-tight sm:text-5xl",
          item.penalty === "DNF" ? "text-danger" : "text-ink"
        )}
      >
        {formatSolveResult(item)}
      </strong>
      {meta.length ? <p className="mb-0 mt-1 text-xs text-muted">{meta.join(" · ")}</p> : null}
      {behindPb === null ? null : (
        <p className="mb-0 mt-1 text-xs text-muted">
          {behindPb === 0 ? t("history.detail.isPb") : t("history.detail.behindPb", { time: formatSolveTime(behindPb).replace(/^00:0?/, "") })}
        </p>
      )}
      {averages && averages.ao5 !== undefined ? (
        <p className="mb-0 mt-1 text-xs text-muted">
          {[averages.ao5, averages.ao12]
            .map((value, index) => (value === undefined ? null : t("history.detail.averageAt", { label: index ? "Ao12" : "Ao5", value: value === null ? "DNF" : formatSolveTime(value).replace(/^00:/, "") })))
            .filter(Boolean)
            .join(" · ")}
        </p>
      ) : null}

      {bundle?.length ? (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-mono text-muted">
            {t("history.multiBlindBundle", { count: bundle.length })}
          </summary>
          <ol className="mb-0 mt-2 pl-5 font-mono text-xs">
            {bundle.map((scramble, index) => (
              <li key={`${index}-${scramble}`} className="break-words">
                {scramble}
              </li>
            ))}
          </ol>
        </details>
      ) : (
        <p className="mb-0 mt-4 break-words font-mono text-sm leading-relaxed">
          {item.inputKind === "scramble" ? item.input : t("history.sixFaceState")}
        </p>
      )}

      {item.tags.length ? (
        <div className="mt-3 flex flex-wrap gap-1">
          {item.tags.map(tag => (
            <span key={tag} className="inline-flex items-center rounded-full bg-surface-3 px-2 py-0.5 text-xs font-semibold leading-none text-ink">
              {tag}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {penaltyButton("+2", "bg-warning-soft text-ink")}
        {penaltyButton("DNF", "bg-danger-soft text-danger")}
        <Button
          variant="soft"
          size="sm"
          icon={<Copy aria-hidden="true" />}
          onClick={() => {
            const text = [formatSolveResult(item), item.inputKind === "scramble" ? item.input : ""].filter(Boolean).join("  ");
            void Promise.resolve(navigator.clipboard?.writeText(text) ?? Promise.reject()).then(
              () => toast(t("history.copied")),
              () => toast(t("history.copyFailed")),
            );
          }}
        >
          {t("history.copySolve")}
        </Button>
        <Button variant="soft" size="sm" icon={<Pencil aria-hidden="true" />} onClick={() => onEdit(item)}>
          {t("history.editSolve")}
        </Button>
        <Button variant="danger" size="sm" icon={<Trash2 aria-hidden="true" />} onClick={() => onDelete(item)}>
          {t("history.deleteRow")}
        </Button>
      </div>

      {phases.length && phaseTotal > 0 ? (
        <div className="mt-5">
          <h3 className="mb-2 text-xs font-semibold text-muted">{t("history.detail.phases")}</h3>
          <div className="flex h-3 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={t("history.detail.phases")}>
            {phases.map(split => (
              <span key={split.phase} style={{ width: `${(split.elapsedMs / phaseTotal) * 100}%`, background: phaseColor(split.phase) }} />
            ))}
          </div>
          <dl className="m-0 mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted sm:grid-cols-4">
            {phases.map(split => (
              <div key={split.phase} className="flex items-center gap-1.5">
                <span className="size-2 shrink-0 rounded-full" style={{ background: phaseColor(split.phase) }} aria-hidden="true" />
                <dt className="font-semibold text-ink">{split.phase}</dt>
                <dd className="m-0 tabular-nums">{(split.elapsedMs / 1000).toFixed(2)}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      {pauseRows.length ? (
        <div className="mt-5">
          <h3 className="mb-2 text-xs font-semibold text-muted">{t("history.detail.pauses")}</h3>
          <ul className="m-0 grid list-none grid-cols-1 gap-1 p-0 text-sm sm:grid-cols-3">
            {pauseRows.map(row => (
              <li
                key={row.phase}
                className={cn("rounded-lg px-3 py-2", row.slow ? "bg-warning-soft text-ink" : "bg-surface-2 text-ink")}
              >
                <span className="font-semibold">{row.phase}</span>{" "}
                <span className="tabular-nums">{(row.ms / 1000).toFixed(2)}s</span>
                {row.averageMs !== null ? (
                  <span className="block text-xs text-muted">
                    {t("history.detail.pauseAverage", { value: (row.averageMs / 1000).toFixed(2) })}
                    {row.slow ? ` · ${t("history.detail.pauseSlow")}` : ""}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {item.solution.trim() || item.moveTimes ? (
        <div className="mt-5 flex flex-wrap gap-2">
          {item.solution.trim() ? (
            <Button variant="primary" size="sm" icon={<Play aria-hidden="true" />} onClick={() => onReplay(item)}>
              {t("history.detail.replay")}
            </Button>
          ) : null}
          {item.moveTimes ? (
            <Button variant="soft" size="sm" icon={<BarChart3 aria-hidden="true" />} onClick={() => onAnalyze(item)}>
              {t("analysis.open")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
