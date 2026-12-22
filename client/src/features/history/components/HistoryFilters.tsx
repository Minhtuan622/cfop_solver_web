import { Select } from "@/components/ui/Select";
import { SearchFilterBar } from "@/components/common/SearchFilterBar";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  TIMER_EVENTS,
  timerEventLabel,
  type TimerEventId,
} from "@/lib/timerEvents";
import { DEFAULT_SESSION_ID, type SolveSession } from "@/lib/solveSessions";
import { HISTORY_RANGES, type HistoryFilter, type HistoryRange } from "../lib/historyView";

export function HistoryFilters({
  filter,
  tags,
  sessions = [],
  onChange,
  inSheet = false,
}: {
  filter: HistoryFilter;
  tags: string[];
  sessions?: SolveSession[];
  onChange: (patch: Partial<HistoryFilter>) => void;
  /** Đang nằm trong bảng "Lọc" của điện thoại: bỏ nền, không gom bộ lọc thêm lần nữa. */
  inSheet?: boolean;
}) {
  const { language, t } = useLanguage();
  const sessionFilter = filter.sessionFilter ?? "all";
  const rangeDays = filter.rangeDays ?? "all";
  const activeCount =
    Number(rangeDays !== "all") +
    Number(filter.eventFilter !== "all") +
    Number(sessionFilter !== "all") +
    Number(filter.tag !== "all");
  const selectClass = inSheet ? undefined : "sm:w-44";

  return (
    <SearchFilterBar
      className={inSheet ? undefined : "mt-4"}
      bare={inSheet}
      collapseOnPhone={false}
      query={filter.query}
      onQueryChange={query => onChange({ query })}
      searchLabel={t("history.searchLabel")}
      inputId="history-search"
      activeCount={activeCount}
      onReset={() => onChange({ eventFilter: "all", sessionFilter: "all", tag: "all", rangeDays: "all" })}
    >
      <Select
        id="history-range-filter"
        aria-label={t("history.rangeFilterLabel")}
        className={selectClass}
        value={String(rangeDays)}
        onChange={event =>
          onChange({ rangeDays: (event.target.value === "all" ? "all" : Number(event.target.value)) as HistoryRange })
        }
      >
        <option value="all">{t("history.rangeAll")}</option>
        {HISTORY_RANGES.map(days => (
          <option key={days} value={String(days)}>
            {days === 365 ? t("history.rangeYear") : t("history.rangeDays", { days })}
          </option>
        ))}
      </Select>
      <Select
        id="history-event-filter"
        aria-label={t("history.eventFilterLabel")}
        className={selectClass}
        value={filter.eventFilter}
        onChange={event =>
          onChange({ eventFilter: event.target.value as "all" | TimerEventId })
        }
      >
        <option value="all">{t("history.allEvents")}</option>
        {TIMER_EVENTS.map(event => (
          <option key={event.id} value={event.id}>
            {timerEventLabel(event.id, language)}
          </option>
        ))}
      </Select>
      {sessions.length ? (
        <Select
          id="history-session-filter"
          aria-label={t("history.sessionFilterLabel")}
          className={selectClass}
          value={sessionFilter}
          onChange={event => onChange({ sessionFilter: event.target.value })}
        >
          <option value="all">{t("history.allSessions")}</option>
          <option value={DEFAULT_SESSION_ID}>{t("timer.session.default")}</option>
          {sessions.map(session => (
            <option key={session.id} value={session.id}>
              {session.kind === "practice" ? "◎ " : ""}
              {session.name}
            </option>
          ))}
        </Select>
      ) : null}
      <Select
        id="history-tag-filter"
        aria-label={t("history.tagFilterLabel")}
        className={selectClass}
        value={filter.tag}
        onChange={event => onChange({ tag: event.target.value })}
      >
        <option value="all">{t("history.allTags")}</option>
        {tags.map(item => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </Select>
    </SearchFilterBar>
  );
}
