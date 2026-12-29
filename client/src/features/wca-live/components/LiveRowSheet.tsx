import { useRef, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import type { Translate } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { flagEmoji } from "@/features/wca/lib/wcaCalendar";
import { recordTone, type WcaLiveAttempt, type WcaLiveRoundResults, type WcaLiveRow } from "@shared/wcaLive";
import { countryName, liveRowKeys, liveStats, rankTone } from "../lib/liveTable";
import { AttemptText, StatValue } from "./LiveValues";

/** Tên của nút mở từng lượt, đủ tên và hạng cho trình đọc màn hình. */
export function rowLabel(row: WcaLiveRow, t: Translate) {
  return row.position === null
    ? t("live.openRowNoRank", { name: row.name })
    : t("live.openRow", { name: row.name, rank: row.position });
}

/**
 * Bảng từng lượt của một người. Nhớ theo định danh nên số mới về, hạng đổi thì vẫn đúng người;
 * người đó không còn trong kết quả thì giữ số lần cuối và nói rõ. Đóng thì focus về đúng nút đã mở.
 */
export function useLiveRowSheet(data: WcaLiveRoundResults, eventId: string) {
  const { t } = useLanguage();
  const [selected, setSelected] = useState<{ key: string; row: WcaLiveRow } | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const keys = liveRowKeys(data.rows);
  const index = selected ? keys.indexOf(selected.key) : -1;
  const row = index >= 0 ? data.rows[index]! : selected?.row;
  const open = (key: string, opener: HTMLElement | null) => {
    const next = data.rows[keys.indexOf(key)];
    if (!next) return;
    openerRef.current = opener;
    setSelected({ key, row: next });
  };
  const node = (
    <Sheet open={selected !== null} onOpenChange={next => !next && setSelected(null)} title={row?.name ?? ""} returnFocusRef={openerRef}>
      {row ? (
        <>
          {index < 0 ? (
            <p role="status" className="m-0 px-5 pb-2 text-sm text-muted">
              {t("live.detail.gone")}
            </p>
          ) : null}
          <ResultDetail row={row} data={data} eventId={eventId} />
        </>
      ) : null}
    </Sheet>
  );
  return { open, isOpen: selected !== null, node };
}

function attemptNote(attempt: WcaLiveAttempt): string | null {
  if (attempt.text === "DNF") return attempt.mark ? "live.detail.dnfDropped" : "live.detail.dnf";
  if (attempt.text === "DNS") return attempt.mark ? "live.detail.dnsDropped" : "live.detail.dns";
  if (attempt.mark === "best") return "live.detail.droppedBest";
  if (attempt.mark === "worst") return "live.detail.droppedWorst";
  return null;
}

function ResultDetail({ row, data, eventId }: { row: WcaLiveRow; data: WcaLiveRoundResults; eventId: string }) {
  const { t, language } = useLanguage();
  const stats = liveStats(data.attemptCount, data.sortBy, eventId);
  const item = "flex items-baseline justify-between gap-4 py-2";
  return (
    <dl className="m-0 flex flex-col px-5 pb-4 text-sm">
      <div className={item}>
        <dt className="text-muted">{t("live.col.rank")}</dt>
        <dd className="m-0 text-right">
          <span className={cn("inline-block min-w-7 rounded-md px-1.5 text-center font-semibold tabular-nums", rankTone(row))}>
            {row.position ?? "—"}
          </span>
          {row.advancing || row.advancingQuestionable ? (
            <span className="block text-xs text-muted">{t(row.advancing ? "live.detail.advancing" : "live.detail.maybeAdvancing")}</span>
          ) : null}
        </dd>
      </div>
      {row.countryIso2 ? (
        <div className={item}>
          <dt className="text-muted">{t("live.col.country")}</dt>
          <dd className="m-0 text-right">
            <span aria-hidden="true">{flagEmoji(row.countryIso2)}</span> {countryName(row.countryIso2, language)}
          </dd>
        </div>
      ) : null}
      {row.attempts.map((attempt, i) => {
        const note = attemptNote(attempt);
        return (
          <div key={i} className={item}>
            <dt className="shrink-0 text-muted">{t("live.detail.attempt", { n: i + 1 })}</dt>
            <dd className="m-0 text-right tabular-nums">
              {attempt.text ? <AttemptText attempt={attempt} /> : "—"}
              {note ? <span className="block text-xs text-muted">{t(note)}</span> : null}
            </dd>
          </div>
        );
      })}
      {stats.map((stat, i) => {
        const tag = row[stat.recordKey];
        return (
          <div key={stat.key} className={item}>
            <dt className="text-muted">{t(stat.key === "average" ? "live.col.average" : "live.col.best")}</dt>
            <dd className={cn("m-0 text-right tabular-nums", i === 0 && "font-semibold")}>
              {row[stat.key] ? <StatValue row={row} stat={stat} /> : "—"}
              {tag ? <span className="block text-xs font-normal text-muted">{t(`live.record.${recordTone(tag)}`)}</span> : null}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
