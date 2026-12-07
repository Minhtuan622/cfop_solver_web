import { useState, type ReactNode } from "react";
import { Link } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { SolveActionsMenu } from "@/components/common/SolveActionsMenu";
import { ChevronUp } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveResult, type SolveHistoryEntry, type SolvePenalty } from "@/lib/solveHistory";
import type { TimerMetricKey } from "@/lib/timerRecords";
import { cn } from "@/lib/utils";
import type { TimerAverages } from "../lib/useTimerMetrics";

export const RECENT_SOLVES = 10;

export type TimerRecentProps = {
  /** Lượt đang hiển thị của event và phiên hiện tại, mới nhất đứng đầu. */
  entries: SolveHistoryEntry[];
  isMultiBlind: boolean;
  pb: number | null | undefined;
  averages: TimerAverages;
  formatMetric: (value: number | null | undefined) => string;
  digest: { streak: number; todayCount: number };
  onSelectMetric: (key: TimerMetricKey) => void;
  onPenalty: (entry: SolveHistoryEntry, penalty: Exclude<SolvePenalty, "none">) => void;
  onEdit: (entry: SolveHistoryEntry) => void;
  onDelete: (entry: SolveHistoryEntry) => void;
};

function StatButton({
  label,
  value,
  enabled,
  onClick,
}: {
  label: string;
  value: string;
  enabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={!enabled}
      onClick={onClick}
      className="w-full rounded-panel px-2 py-2 text-left transition-colors hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <small className="block text-xs font-semibold text-muted">{label}</small>
      <strong className="mt-1 block font-display text-2xl font-bold tabular-nums tracking-tight text-ink">{value}</strong>
    </button>
  );
}

function RecentRow({
  entry,
  onPenalty,
  onEdit,
  onDelete,
}: {
  entry: SolveHistoryEntry;
  onPenalty: TimerRecentProps["onPenalty"];
  onEdit: TimerRecentProps["onEdit"];
  onDelete: TimerRecentProps["onDelete"];
}) {
  const { language } = useLanguage();
  const clock = new Date(entry.createdAt).toLocaleTimeString(language === "vi" ? "vi-VN" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const scramble = entry.inputKind === "scramble" && !entry.multiBlind ? entry.input : "";
  return (
    <li className="flex items-center gap-3 rounded-panel px-3 py-2 transition-colors hover:bg-surface-2">
      <strong
        className={cn(
          "min-w-[4.5rem] shrink-0 text-base font-semibold tabular-nums",
          entry.penalty === "DNF" ? "text-danger" : "text-ink"
        )}
      >
        {formatSolveResult(entry)}
      </strong>
      <span className="shrink-0 text-xs tabular-nums text-muted">{clock}</span>
      <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted" title={scramble || undefined}>
        {scramble}
      </span>
      {entry.penalty === "+2" ? (
        <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold leading-none text-ink">+2</span>
      ) : null}
      <SolveActionsMenu entry={entry} onPenalty={onPenalty} onEdit={onEdit} onDelete={onDelete} />
    </li>
  );
}

/** Thống kê nhanh (PB, Ao5, Ao12) và các lượt gần nhất. Dùng trong cột phải và trong bottom sheet. */
export function TimerRecentContent(props: TimerRecentProps) {
  const { entries, isMultiBlind, pb, averages, formatMetric, digest, onSelectMetric } = props;
  const { t } = useLanguage();
  return (
    <>
      <p className="mb-0 px-1 text-xs text-muted">
        {digest.streak > 0 ? `${t("timer.digestStreak", { days: digest.streak })} · ` : ""}
        {t("timer.digestToday", { count: digest.todayCount })}
      </p>
      <div className={cn("mt-3 grid gap-2", isMultiBlind ? "grid-cols-1" : "grid-cols-3")}>
        <StatButton
          label={isMultiBlind ? t("timer.bestScore") : t("timer.pb")}
          value={formatMetric(pb)}
          enabled={pb !== undefined}
          onClick={() => onSelectMetric("pb")}
        />
        {!isMultiBlind ? (
          <>
            <StatButton label="AO5" value={formatMetric(averages.ao5)} enabled={averages.ao5 !== undefined} onClick={() => onSelectMetric("ao5")} />
            <StatButton label="AO12" value={formatMetric(averages.ao12)} enabled={averages.ao12 !== undefined} onClick={() => onSelectMetric("ao12")} />
          </>
        ) : null}
      </div>
      {entries.length ? (
        <ul className="m-0 mt-3 max-h-96 list-none overflow-y-auto p-0">
          {entries.slice(0, RECENT_SOLVES).map(entry => (
            <RecentRow key={entry.id} entry={entry} onPenalty={props.onPenalty} onEdit={props.onEdit} onDelete={props.onDelete} />
          ))}
        </ul>
      ) : (
        <p className="mb-0 mt-4 px-1 text-sm text-muted">{t("timer.recent.empty")}</p>
      )}
      <div className="mt-3 flex justify-center">
        <Link href="/history" className={buttonClass("link", "sm")}>
          {t("timer.recent.openResults")} →
        </Link>
      </div>
    </>
  );
}

/** Cột phải của trang Bấm giờ (từ màn lg trở lên). */
export function TimerRecentAside({ extra, ...props }: TimerRecentProps & { extra?: ReactNode }) {
  const { t } = useLanguage();
  return (
    <aside data-focus-hide aria-labelledby="timer-recent-heading" className="col-span-12 mx-auto hidden w-full max-w-3xl lg:block">
      <div className="flex flex-col gap-4">
        <div className="p-1">
          <h2 id="timer-recent-heading" className="mb-2 px-1 text-base font-semibold tracking-tight">
            {t("timer.recent.title")}
          </h2>
          <TimerRecentContent {...props} />
        </div>
        {extra}
      </div>
    </aside>
  );
}

/** Dưới lg: thanh tóm tắt dính đáy, bấm vào thì trượt bottom sheet lên. */
export function TimerRecentSheet({
  open: controlledOpen,
  onOpenChange,
  ...props
}: TimerRecentProps & { open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const { t } = useLanguage();
  const [ownOpen, setOwnOpen] = useState(false);
  const open = controlledOpen ?? ownOpen;
  const setOpen = onOpenChange ?? setOwnOpen;
  return (
    <>
      <div data-focus-hide data-kb-hide className="hidden fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 px-4 md:bottom-4 lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("timer.recent.openSheet")}
          className="flex w-full items-center justify-between gap-3 rounded-panel bg-surface-3 px-4 py-3 text-sm transition-colors hover:bg-surface-3/80 focus-visible:ring-4 focus-visible:ring-primary/20 coarse:min-h-11"
        >
          <span className="font-semibold">{t("timer.recent.title")}</span>
          <span className="ml-auto truncate tabular-nums text-muted">
            {t("timer.digestAo5", { value: props.formatMetric(props.averages.ao5) })}
          </span>
          <ChevronUp className="shrink-0 text-base text-muted" aria-hidden="true" />
        </button>
      </div>
      <Sheet open={open} onOpenChange={setOpen} title={t("timer.recent.title")}>
        <TimerRecentContent {...props} />
      </Sheet>
    </>
  );
}

/** Hàng số liệu gọn ngay dưới đồng hồ (bố cục Tập trung). */
export function TimerFocusStats({
  isMultiBlind,
  pb,
  averages,
  count,
  formatMetric,
  onSelectMetric,
}: Pick<TimerRecentProps, "isMultiBlind" | "pb" | "averages" | "formatMetric" | "onSelectMetric"> & { count: number }) {
  const { t } = useLanguage();
  return (
    <div data-focus-hide className="mx-auto mt-6 flex max-w-xl justify-center gap-2 text-center sm:gap-6">
      {!isMultiBlind ? (
        <>
          <FocusStat label="Ao5" value={formatMetric(averages.ao5)} enabled={averages.ao5 !== undefined} onClick={() => onSelectMetric("ao5")} />
          <FocusStat label="Ao12" value={formatMetric(averages.ao12)} enabled={averages.ao12 !== undefined} onClick={() => onSelectMetric("ao12")} />
        </>
      ) : null}
      <FocusStat
        label={isMultiBlind ? t("timer.bestScore") : t("timer.focus.best")}
        value={formatMetric(pb)}
        enabled={pb !== undefined}
        onClick={() => onSelectMetric("pb")}
      />
      <FocusStat label={t("timer.focus.count")} value={String(count)} enabled={false} onClick={() => undefined} />
    </div>
  );
}

function FocusStat({ label, value, enabled, onClick }: { label: string; value: string; enabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={!enabled}
      onClick={onClick}
      className="min-w-16 rounded-panel px-3 py-2 transition-colors hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-default disabled:hover:bg-transparent"
    >
      <small className="block text-xs font-semibold text-muted">{label}</small>
      <strong className="mt-0.5 block font-display text-xl font-bold tabular-nums tracking-tight text-ink sm:text-2xl">{value}</strong>
    </button>
  );
}
