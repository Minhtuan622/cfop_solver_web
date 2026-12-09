import { useState } from "react";
import { ArrowDown, ArrowUp, Calendar3, ChevronDown, Layers, Medal, Trophy } from "@/components/ui/Icon";
import { LoadingTransition } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { wcaTimerComparison } from "@/features/wca/lib/wcaTimerComparison";
import {
  compareBarWidths,
  comparisonMessage,
  formatWcaTime,
  rankParts,
  rankSummary,
  wcaEventName,
  type WcaProfileData,
  type WcaRecordRow,
} from "../lib/profilePresentation";

const chipClass = "inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-muted";
const NO_RANKS = { world: null, continental: null, country: null };

function PrTile({ label, time, ranks }: { label: string; time: number | null | undefined; ranks: WcaRecordRow["singleRanks"] }) {
  const { language } = useLanguage();
  return (
    <div className="rounded-panel bg-surface-2 p-4">
      <p className="m-0 text-sm text-muted">{label}</p>
      <p className="m-0 mt-1 text-4xl font-semibold tabular-nums tracking-tight text-ink">{formatWcaTime(time)}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {rankParts(ranks, language).map(part => (
          <span key={part} className={chipClass}>
            {part}
          </span>
        ))}
      </div>
    </div>
  );
}

function CompareRow({ row }: { row: ReturnType<typeof wcaTimerComparison>[number] }) {
  const { t } = useLanguage();
  const widths = compareBarWidths(row.timerMs, row.wcaMs);
  const timerFaster = row.deltaMs !== null && row.deltaMs < 0;
  const wcaFaster = row.deltaMs !== null && row.deltaMs > 0;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="m-0 text-sm font-medium text-ink">{row.label}</p>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${timerFaster ? "bg-success-soft text-success" : wcaFaster ? "bg-warning-soft text-ink" : "bg-surface-2 text-muted"}`}
        >
          {timerFaster ? <ArrowDown className="text-xs" aria-hidden="true" /> : null}
          {wcaFaster ? <ArrowUp className="text-xs" aria-hidden="true" /> : null}
          {comparisonMessage(row.deltaMs, t)}
        </span>
      </div>
      <div className="mt-2 space-y-1.5">
        {([
          ["profile.compare.timer", row.timerMs, widths?.timer, "bg-primary"],
          ["profile.compare.wca", row.wcaMs, widths?.wca, "bg-surface-3"],
        ] as const).map(([key, ms, width, tone]) => (
          <div key={key} className="flex items-center gap-3 text-xs">
            <span className="w-12 shrink-0 text-muted">{t(key)}</span>
            <span className="flex min-w-0 flex-1 items-center">
              {width ? <span className={`h-2 rounded-full ${tone}`} style={{ width: `${width}%` }} /> : null}
            </span>
            <b className="w-16 shrink-0 text-right font-semibold tabular-nums text-ink">{ms === null ? "—" : formatSolveTime(ms)}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

function Counter({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: string; detail?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-panel bg-surface-2 p-3">
      <p className="m-0 flex items-center gap-1.5 text-xs text-muted">
        <span aria-hidden="true" className="shrink-0 text-sm [&>svg]:block">{icon}</span>
        <span className="min-w-0 truncate">{label}</span>
      </p>
      <p className="m-0 font-display text-2xl leading-none font-bold tabular-nums text-ink">{value}</p>
      {detail ? <p className="m-0 text-xs text-muted">{detail}</p> : null}
    </div>
  );
}

export function WcaProfileDetails({
  profile,
  entries,
}: {
  profile: WcaProfileData;
  entries: SolveHistoryEntry[];
}) {
  const { language, t } = useLanguage();
  const [showAllRecords, setShowAllRecords] = useState(false);
  const threeByThree = profile.personalRecords.find(record => record.eventId === "333");
  const locale = language === "vi" ? "vi-VN" : "en-US";
  const rows = wcaTimerComparison(
    entries,
    threeByThree ?? { singleCentiseconds: null, averageCentiseconds: null }
  );
  return (
    <LoadingTransition className="mt-5 space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <PrTile label={t("profile.compare.single")} time={threeByThree?.singleCentiseconds} ranks={threeByThree?.singleRanks ?? NO_RANKS} />
        <PrTile label={t("profile.compare.average")} time={threeByThree?.averageCentiseconds} ranks={threeByThree?.averageRanks ?? NO_RANKS} />
      </div>

      <div>
        <h3 className="m-0 text-sm font-semibold text-ink">{t("profile.compare.title")}</h3>
        <p className="m-0 mt-0.5 text-xs text-muted">{t("profile.compare.hint")}</p>
        <div className="mt-4 space-y-5">
          {rows.map(row => (
            <CompareRow key={row.key} row={row} />
          ))}
        </div>
      </div>

      <div className="@container">
      <div className="grid grid-cols-2 gap-3 @xl:grid-cols-4">
        <Counter icon={<Calendar3 aria-hidden="true" />} label={t("profile.wcaCompetitions")} value={profile.competitionCount.toLocaleString(locale)} />
        <Counter icon={<Layers aria-hidden="true" />} label={t("profile.wcaSolves")} value={profile.totalSolves.toLocaleString(locale)} />
        <Counter
          icon={<Medal aria-hidden="true" />}
          label={t("profile.wcaMedals")}
          value={profile.medals.total.toLocaleString(locale)}
          detail={t("profile.wcaMedalsBreakdown", { gold: profile.medals.gold, silver: profile.medals.silver, bronze: profile.medals.bronze })}
        />
        <Counter
          icon={<Trophy aria-hidden="true" />}
          label={t("profile.wcaRecords")}
          value={profile.records.total.toLocaleString(locale)}
          detail={t("profile.wcaRecordsBreakdown", { world: profile.records.world, continental: profile.records.continental, national: profile.records.national })}
        />
      </div>
      </div>

      <div>
        <button
          type="button"
          aria-expanded={showAllRecords}
          onClick={() => setShowAllRecords(value => !value)}
          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-panel bg-surface-2 px-4 py-3 text-left text-sm font-semibold text-ink transition-colors hover:bg-surface-3"
        >
          {showAllRecords
            ? t("profile.wcaRecordsHide")
            : t("profile.wcaRecordsToggle", { count: profile.personalRecords.length })}
          <ChevronDown aria-hidden="true" className={showAllRecords ? "rotate-180" : ""} />
        </button>
        {showAllRecords ? (
          <div className="mt-3 w-full overflow-x-auto">
            <table className="w-full text-left text-sm [&_td]:px-3 [&_td]:py-2 [&_td]:align-middle [&_th]:px-3 [&_th]:py-2 [&_th]:align-middle [&_th]:font-semibold [&_th]:text-muted">
              <thead>
                <tr>
                  <th scope="col">{t("profile.wcaEvent")}</th>
                  <th scope="col">{t("profile.wcaSingle")}</th>
                  <th scope="col">{t("profile.wcaAverage")}</th>
                  <th scope="col">{t("profile.wcaRankSingle")}</th>
                  <th scope="col">{t("profile.wcaRankAverage")}</th>
                </tr>
              </thead>
              <tbody>
                {profile.personalRecords.map(record => (
                  <tr key={record.eventId}>
                    <th scope="row" className="!font-medium !text-ink">
                      <span className="flex items-center gap-2.5">
                        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-surface-2 text-xs font-bold text-muted">
                          {record.eventId.slice(0, 3)}
                        </span>
                        {wcaEventName(record.eventId, language)}
                      </span>
                    </th>
                    <td className="tabular-nums">{formatWcaTime(record.singleCentiseconds)}</td>
                    <td className="tabular-nums">{formatWcaTime(record.averageCentiseconds)}</td>
                    <td className="text-muted">{rankSummary(record.singleRanks, language)}</td>
                    <td className="text-muted">{rankSummary(record.averageRanks, language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </LoadingTransition>
  );
}
