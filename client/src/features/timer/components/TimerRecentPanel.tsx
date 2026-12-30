import { ScrambleMoves } from "@/components/common/ScrambleMoves";
import { formatSeconds } from "@/lib/formatShortSolveTime";
import { formatTime, localeOf } from "@/lib/locale";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { Button } from "@/components/ui/Button";
import { Badge, PenaltyBadge } from "@/components/ui/Badge";
import { RECORD_MARK_LABEL, type RecordMark } from "@/features/history/lib/recordMarks";
import { SolveActionsMenu } from "@/components/common/SolveActionsMenu";
import { ChevronUp } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { effectiveTime, formatSolveResult, formatSolveTime, isFmcEntry, type SolveHistoryEntry, type SolvePenalty } from "@/lib/solveHistory";
import type { TimerMetricKey } from "@/lib/timerRecords";
import { cn } from "@/lib/utils";
import type { TimerAverages } from "../lib/useTimerMetrics";
import { ao5Target } from "../lib/ao5Target";
import { videoEndpointEvidence } from "../lib/videoEndpointEvidence";
import { EmptyState } from "@/components/ui/StudioFeedback";

export const RECENT_SOLVES = 10;

export type TimerRecentProps = {
  /** Lượt đang hiển thị của event và phiên hiện tại, mới nhất đứng đầu. */
  entries: SolveHistoryEntry[];
  isMultiBlind: boolean;
  pb: number | null | undefined;
  averages: TimerAverages;
  formatMetric: (value: number | null | undefined) => string;
  /** goal: mục tiêu số lượt mỗi ngày, 0 là tắt. */
  digest: { streak: number; todayCount: number; goal?: number };
  onSelectMetric: (key: TimerMetricKey) => void;
  onPenalty: (entry: SolveHistoryEntry, penalty: Exclude<SolvePenalty, "none">) => void;
  onEdit: (entry: SolveHistoryEntry) => void;
  onDelete: (entry: SolveHistoryEntry) => void;
  /** Nhãn PB tính trên cả lịch sử, theo id lượt giải. */
  marks?: ReadonlyMap<string, RecordMark[]>;
  /** 6x6, 7x7 và bịt mắt: ô thứ ba là Mo3 thay cho Ao12. */
  meanOfThree?: boolean;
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
  marks,
}: {
  entry: SolveHistoryEntry;
  marks?: RecordMark[];
  onPenalty: TimerRecentProps["onPenalty"];
  onEdit: TimerRecentProps["onEdit"];
  onDelete: TimerRecentProps["onDelete"];
}) {
  const { language, t } = useLanguage();
  const clock = formatTime(entry.createdAt, localeOf(language), {
    hour: "2-digit",
    minute: "2-digit",
  });
  const scramble = entry.inputKind === "scramble" && !entry.multiBlind ? entry.input : "";
  return (
    <li className="flex items-center gap-3 rounded-panel px-3 py-2 transition-colors hover:bg-surface-2">
      {/* Bấm vào lượt giải là mở luôn hộp chỉnh sửa; menu bên phải vẫn giữ +2, DNF, xóa. */}
      <button
        type="button"
        onClick={() => onEdit(entry)}
        aria-label={`${t("timer.edit")} ${formatSolveResult(entry)}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-panel text-left"
      >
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
          <ScrambleMoves scramble={scramble} />
        </span>
        {marks?.map(mark => (
          <Badge key={mark} tone="primary">{t(RECORD_MARK_LABEL[mark])}</Badge>
        ))}
        {entry.penalty === "+2" ? (
          <PenaltyBadge penalty="+2" />
        ) : null}
      </button>
      <SolveActionsMenu entry={entry} label={t("timer.recent.menuOf", { time: `${formatSolveResult(entry)} · ${clock}` })} onPenalty={onPenalty} onEdit={onEdit} onDelete={onDelete} />
    </li>
  );
}

/** Thống kê nhanh (PB, Ao5, Ao12) và các lượt gần nhất. Dùng trong cột phải và trong bottom sheet. */
export function TimerRecentContent(props: TimerRecentProps) {
  const { entries, isMultiBlind, pb, averages, formatMetric, digest, onSelectMetric, meanOfThree } = props;
  const { t } = useLanguage();
  const [shown, setShown] = useState(RECENT_SOLVES);
  return (
    <>
      <p className="mb-0 px-1 text-xs text-muted">
        {digest.streak > 0 ? `${t("timer.digestStreak", { days: digest.streak })} · ` : ""}
        {digest.goal ? t("timer.digestTodayGoal", { count: digest.todayCount, goal: digest.goal }) : t("timer.digestToday", { count: digest.todayCount })}
      </p>
      {digest.goal ? (
        <ProgressBar
          className="mt-2"
          size="xs"
          value={Math.min(digest.todayCount, digest.goal)}
          max={digest.goal}
          label={t("timer.dailyGoal.title")}
          valueText={`${digest.todayCount}/${digest.goal}`}
        />
      ) : null}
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
            {meanOfThree ? (
              <StatButton label="MO3" value={formatMetric(averages.mo3)} enabled={averages.mo3 !== undefined} onClick={() => onSelectMetric("mo3")} />
            ) : (
              <StatButton label="AO12" value={formatMetric(averages.ao12)} enabled={averages.ao12 !== undefined} onClick={() => onSelectMetric("ao12")} />
            )}
          </>
        ) : null}
      </div>
      {entries.length ? (
        <>
        <ul className="m-0 mt-3 max-h-96 list-none overflow-y-auto p-0">
          {entries.slice(0, shown).map(entry => (
            <RecentRow key={entry.id} entry={entry} onPenalty={props.onPenalty} onEdit={props.onEdit} onDelete={props.onDelete} marks={props.marks?.get(entry.id)} />
          ))}
        </ul>
        {entries.length > shown ? (
          <Button type="button" variant="ghost" size="sm" className="mt-1 coarse:min-h-11" onClick={() => setShown(value => value + RECENT_SOLVES * 2)}>
            {t("timer.moreSolves")}
          </Button>
        ) : null}
        </>
      ) : (
        <EmptyState compact title={t("timer.recent.empty")} />
      )}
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
/** Đáy sân khấu Bấm giờ: Ao5/Ao12 góc trái, Tốt nhất/Số lần góc phải, dải lượt gần đây ở giữa. */
export function TimerFocusStats({
  isMultiBlind,
  pb,
  averages,
  count,
  formatMetric,
  onSelectMetric,
  entries = [],
  onEditEntry,
  meanOfThree = false,
  dailyGoal,
  onMore,
}: Pick<TimerRecentProps, "isMultiBlind" | "pb" | "averages" | "formatMetric" | "onSelectMetric" | "meanOfThree"> & {
  /** Mục tiêu số lượt hôm nay (mọi loại Rubik); không có hoặc goal 0 thì không hiện. */
  dailyGoal?: { count: number; goal: number };
  count: number;
  entries?: SolveHistoryEntry[];
  /** Bấm một lượt trong dải gần đây là mở thẳng hộp chỉnh sửa lượt đó. */
  onEditEntry?: (entry: SolveHistoryEntry) => void;
  /** Màn rộng không đủ chỗ cho cả dải: mở danh sách lượt gần đây. */
  onMore?: () => void;
}) {
  const { t } = useLanguage();
  const recent = entries.slice(0, 10);
  const pbEntry = isMultiBlind || pb === undefined || pb === null ? null : recent.find(entry => effectiveTime(entry) === pb) ?? null;
  // FMC tính bằng số nước, nhiều khối bịt mắt không có ao5: chỉ báo mốc cho các nội dung bấm giờ thường.
  const targets = useMemo(
    () => (isMultiBlind || entries.some(isFmcEntry) ? null : { ao5: ao5Target(entries, 5), ao12: ao5Target(entries, 12) }),
    [entries, isMultiBlind],
  );
  const hintFor = (target: ReturnType<typeof ao5Target> | undefined) => {
    if (target?.kind !== "under") return undefined;
    const time = formatSolveTime(target.ms).replace(/^00:/, "");
    // Từ một phút trở lên, câu đầy đủ bị xuống hai dòng trên điện thoại.
    return t(time.includes(":") ? "timer.focus.ao5TargetShort" : "timer.focus.ao5Target", { time });
  };
  const ao5Hint = hintFor(targets?.ao5);
  const ao12Hint = hintFor(targets?.ao12);
  return (
    <div
      data-focus-hide
      className="mt-6 pad:mt-2 short:!mt-0 short:!gap-y-1 grid grid-cols-3 gap-x-2 gap-y-4 text-center max-md:mt-2 max-md:shrink-0 max-md:gap-y-2 [grid-template-areas:'ao5_ao12_best'_'strip_strip_strip'] lg:mt-auto lg:grid-cols-[minmax(9rem,auto)_minmax(0,1fr)_minmax(9rem,auto)] lg:items-end lg:gap-x-8 lg:gap-y-3 lg:text-left lg:[grid-template-areas:'ao5_strip_best'_'ao12_strip_count']"
    >
      {!isMultiBlind ? (
        <>
          <FocusStat area="[grid-area:ao5]" big label="Ao5" value={formatMetric(averages.ao5)} enabled={averages.ao5 !== undefined} onClick={() => onSelectMetric("ao5")} hint={ao5Hint} />
          {meanOfThree ? (
            <FocusStat area="[grid-area:ao12]" label="Mo3" value={formatMetric(averages.mo3)} enabled={averages.mo3 !== undefined} onClick={() => onSelectMetric("mo3")} />
          ) : (
            <FocusStat area="[grid-area:ao12]" label="Ao12" value={formatMetric(averages.ao12)} enabled={averages.ao12 !== undefined} onClick={() => onSelectMetric("ao12")} hint={ao12Hint} />
          )}
        </>
      ) : null}
      <FocusStat
        area="[grid-area:best] lg:!text-right"
        big
        label={isMultiBlind ? t("timer.bestScore") : t("timer.focus.best")}
        value={formatMetric(pb)}
        enabled={pb !== undefined}
        onClick={() => onSelectMetric("pb")}
      />
      <FocusStat area="[grid-area:count] max-lg:!hidden lg:!text-right" label={t("timer.focus.count")} value={String(count)} enabled={false} onClick={() => undefined} />
      {recent.length ? <RecentStrip entries={recent} pbEntry={pbEntry} onEditEntry={onEditEntry} onMore={onMore} /> : null}
      {dailyGoal && dailyGoal.goal > 0 ? (
        <div className="col-span-full flex items-center gap-3 px-1">
          <ProgressBar
            className="min-w-0 flex-1"
            size="xs"
            value={Math.min(dailyGoal.count, dailyGoal.goal)}
            max={dailyGoal.goal}
            label={t("timer.dailyGoal.title")}
            valueText={`${dailyGoal.count}/${dailyGoal.goal}`}
          />
          <span className="shrink-0 text-xs tabular-nums text-muted">
            {t("timer.dailyGoal.progress", { count: dailyGoal.count, goal: dailyGoal.goal })}
          </span>
        </div>
      ) : null}
    </div>
  );
}

function clockOf(entry: SolveHistoryEntry, language: "vi" | "en") {
  return formatTime(entry.createdAt, localeOf(language), { hour: "2-digit", minute: "2-digit" });
}

/**
 * Dải lượt gần đây. Màn hẹp vuốt ngang. Màn rộng chỉ dựng đúng số lượt vừa một hàng, phần còn lại mở
 * qua "Xem thêm": không để nút bị che mà vẫn nhận Tab.
 */
function RecentStrip({
  entries,
  pbEntry,
  onEditEntry,
  onMore,
}: {
  entries: SolveHistoryEntry[];
  pbEntry: SolveHistoryEntry | null;
  onEditEntry?: (entry: SolveHistoryEntry) => void;
  onMore?: () => void;
}) {
  const { language, t } = useLanguage();
  const wide = useMediaQuery("(min-width: 1024px)");
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const key = `${wide}:${width}:${entries.map(entry => `${entry.id}${entry.penalty}${entry.elapsedMs}`).join()}`;
  const [measured, setMeasured] = useState<{ key: string; count: number } | null>(null);
  const measuring = wide && Boolean(onMore) && measured?.key !== key;
  const count = !wide || !onMore || measuring ? entries.length : Math.min(measured!.count, entries.length);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    setWidth(box.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setWidth(box.clientWidth));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!measuring) return;
    const box = boxRef.current;
    if (!box) return;
    const gap = 8;
    const items = Array.from(box.querySelectorAll<HTMLElement>("li[data-solve]"));
    const moreWidth = box.querySelector<HTMLElement>("li[data-more]")?.offsetWidth ?? 0;
    const widths = items.map(item => item.offsetWidth);
    const total = widths.reduce((sum, item) => sum + item + gap, -gap);
    let fit = widths.length;
    if (box.clientWidth > 0 && total > box.clientWidth) {
      let used = moreWidth;
      fit = 0;
      while (fit < widths.length && used + widths[fit]! + gap <= box.clientWidth) used += widths[fit++]! + gap;
    }
    setMeasured({ key, count: fit });
  }, [key, measuring]);

  return (
    <div
      ref={boxRef}
      data-recent-strip
      className="scroll-fade-x-narrow min-w-0 overflow-x-auto [grid-area:strip] tiny:hidden lg:self-end lg:overflow-hidden"
      // Rời dải thì trả về đầu, lượt mới nhất luôn nhìn thấy.
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) event.currentTarget.scrollLeft = 0;
      }}
    >
      <ol className="m-0 flex w-max list-none gap-1.5 p-0 short:mx-auto lg:mx-auto lg:gap-2">
        {entries.slice(0, count).map((entry, index) => (
          <li key={entry.id} data-solve className="shrink-0">
            <button
              type="button"
              onClick={() => onEditEntry?.(entry)}
              aria-label={`${t("timer.edit")} ${formatSolveResult(entry)} · ${clockOf(entry, language)}${index === 0 ? ` · ${t("timer.newest")}` : ""}`}
              className={cn(
                "rounded-2xl px-3 py-2 font-display text-sm font-bold tabular-nums tracking-tight transition-colors lg:px-4 lg:py-2.5 lg:text-base",
                entry === pbEntry ? "bg-ink text-canvas" : "bg-surface text-ink hover:bg-surface-2"
              )}
            >
              {formatSolveResult(entry).replace(/^00:/, "")}
            </button>
          </li>
        ))}
        {onMore && wide && (measuring || count < entries.length) ? (
          <li data-more className="flex shrink-0 items-center">
            <Button type="button" size="sm" variant="ghost" onClick={onMore}>{t("timer.moreSolves")}</Button>
          </li>
        ) : null}
      </ol>
    </div>
  );
}

function FocusStat({
  label,
  value,
  enabled,
  onClick,
  big = false,
  area,
  hint,
}: {
  label: string;
  value: string;
  enabled: boolean;
  onClick: () => void;
  big?: boolean;
  area: string;
  /** Một dòng nhỏ dưới số, ví dụ mốc lượt kế cần để phá kỷ lục. */
  hint?: string;
}) {
  return (
    <button
      type="button"
      disabled={!enabled}
      onClick={onClick}
      className={cn(
        "min-w-0 rounded-panel px-2 py-1.5 text-center transition-colors hover:bg-surface-2 lg:text-left focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-default disabled:hover:bg-transparent lg:px-0 lg:hover:bg-transparent",
        // Điện thoại xoay ngang: nhãn và số chung một dòng để dải lượt gần đây còn nằm trên thanh điều hướng.
        "short:flex short:flex-wrap short:items-baseline short:justify-center short:gap-x-2 short:py-0.5",
        area
      )}
    >
      <small className="block text-xs font-semibold text-muted">{label}</small>
      <strong
        className={cn(
          "mt-0.5 block font-display font-bold tabular-nums tracking-tight text-ink",
          big ? "text-2xl sm:text-3xl lg:text-6xl short:!text-xl" : "text-2xl sm:text-3xl lg:text-3xl short:!text-xl"
        )}
      >
        {value.replace(/^00:/, "")}
      </strong>
      {hint ? <span className="cfop-pb-hint mt-0.5 block text-xs font-medium text-primary">{hint}</span> : null}
    </button>
  );
}

const PHASE_BAR: Record<string, string> = {
  Cross: "bg-phase-cross",
  F2L: "bg-phase-f2l",
  OLL: "bg-phase-oll",
  PLL: "bg-phase-pll",
};

/** Thanh 4 giai đoạn của lượt vừa giải (chỉ hiện khi lượt đó có mốc giai đoạn). */
export function TimerPhaseStrip({ entry }: { entry: SolveHistoryEntry | null | undefined }) {
  const { t } = useLanguage();
  const isVideo = entry?.source === "video";
  const evidence = useMemo(() => entry && isVideo ? videoEndpointEvidence(entry) : null, [entry, isVideo]);
  const phases = (isVideo ? evidence?.splits ?? [] : entry?.phaseSplits ?? []).filter(split => split.elapsedMs > 0);
  if (!phases.length) return null;
  return (
    <div data-focus-hide className="mx-auto mt-2 w-full max-w-4xl max-md:shrink-0">
      {isVideo ? <p className="mb-1 text-xs text-muted">{t("analysis.videoPhaseTitle")}</p> : null}
      <div className="flex gap-1.5" aria-hidden="true">
        {phases.map(split => (
          <span key={split.phase} className={cn("h-3 rounded-full", PHASE_BAR[split.phase])} style={{ flexGrow: split.elapsedMs }} />
        ))}
      </div>
      <dl className="m-0 mt-2 flex gap-1.5">
        {phases.map(split => (
          <div key={split.phase} className="flex min-w-0 gap-1 text-xs sm:text-sm" style={{ flexGrow: split.elapsedMs }}>
            <dt className="font-semibold text-muted">{split.phase}</dt>
            <dd className="m-0 font-semibold tabular-nums text-ink">{formatSeconds(split.elapsedMs)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
