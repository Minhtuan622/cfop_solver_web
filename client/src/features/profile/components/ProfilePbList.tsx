import { localeOf } from "@/lib/locale";
import { useLanguage } from "@/contexts/LanguageContext";
import { effectiveTime, isFmcEntry, type SolveHistoryEntry } from "@/lib/solveHistory";
import { formatShortSolveTime } from "@/lib/formatShortSolveTime";
import { normalizeTimerEventId, timerEventLabel, type TimerEventId } from "@/lib/timerEvents";
import { cn } from "@/lib/utils";

/** PB đơn của từng loại Rubik; bấm một dòng là xem số liệu loại đó. */
export function ProfilePbList({
  entries,
  events,
  event,
  onSelect,
}: {
  entries: readonly SolveHistoryEntry[];
  events: readonly TimerEventId[];
  event: TimerEventId;
  onSelect: (event: TimerEventId) => void;
}) {
  const { t, language } = useLanguage();
  const best = new Map<TimerEventId, { time: number; at: number }>();
  for (const entry of entries) {
    // Số nước FMC và điểm nhiều khối không phải thời gian.
    const time = isFmcEntry(entry) || entry.multiBlind ? null : effectiveTime(entry);
    if (time === null) continue;
    const id = normalizeTimerEventId(entry.eventId);
    const current = best.get(id);
    // Lặp lại đúng PB thì ngày vẫn là ngày lập đầu tiên.
    if (!current || time < current.time || (time === current.time && entry.createdAt < current.at)) best.set(id, { time, at: entry.createdAt });
  }
  const totalMs = entries.reduce((sum, entry) => sum + (isFmcEntry(entry) ? 0 : entry.elapsedMs), 0);
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
  return (
    <section className="rounded-card bg-surface p-4 sm:p-5" aria-label={t("profile.pbList")}>
      <h2 className="m-0 mb-2 text-sm font-semibold">{t("profile.pbList")}</h2>
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 xl:grid-cols-4">
        {events.map(id => {
          const pb = best.get(id);
          return (
            <li key={id}>
              <button
                type="button"
                aria-pressed={id === event}
                onClick={() => onSelect(id)}
                className={cn(
                  "w-full rounded-panel px-3 py-2 text-left transition-colors focus-visible:ring-4 focus-visible:ring-primary/20",
                  id === event ? "bg-primary-soft" : "bg-surface-2 hover:bg-surface-3"
                )}
              >
                <span className="block text-xs text-muted">{timerEventLabel(id, language)}</span>
                <strong className="block font-display text-lg tabular-nums">{pb ? formatShortSolveTime(pb.time) : "DNF"}</strong>
                {pb ? <span className="block text-xs text-muted">{new Date(pb.at).toLocaleDateString(localeOf(language))}</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="m-0 mt-3 text-xs text-muted">{t("profile.totalSolving", { count: entries.length, hours, minutes })}</p>
    </section>
  );
}
