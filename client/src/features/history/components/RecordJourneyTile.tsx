import { useMemo } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { cn } from "@/lib/utils";
import { recordJourney, type RecordStep } from "../lib/recordJourney";

const short = (ms: number) => formatSolveTime(ms).replace(/^00:0?/, "").replace(/^0(\d:)/, "$1");
const day = (time: number) => {
  const date = new Date(time);
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
};

/** Nhãn trục gọn: dưới 100 giây giữ một số lẻ, từ 100 giây đổi sang phút để không tràn khỏi cột nhãn. */
export function axisSeconds(value: number) {
  const seconds = Number(value);
  if (seconds < 100) return `${seconds.toFixed(1)}s`;
  if (seconds < 600) return `${Math.round(seconds)}s`;
  return `${Math.round(seconds / 60)}m`;
}

type Point = { time: number; single?: number; ao5?: number };

function chartData(single: RecordStep[], ao5: RecordStep[]): Point[] {
  const points = new Map<number, Point>();
  for (const step of single) points.set(step.time, { ...points.get(step.time), time: step.time, single: step.value / 1000 });
  for (const step of ao5) points.set(step.time, { ...points.get(step.time), time: step.time, ao5: step.value / 1000 });
  return [...points.values()].sort((a, b) => a.time - b.time);
}

/** Các lần phá kỷ lục single và ao5 theo thời gian, tính trên các lượt đang lọc. */
export function RecordJourneyTile({ entries, className }: { entries: SolveHistoryEntry[]; className?: string }) {
  const { t } = useLanguage();
  const journey = useMemo(() => recordJourney(entries), [entries]);
  const data = useMemo(() => (journey ? chartData(journey.single, journey.ao5) : []), [journey]);
  const latest = journey
    ? [...journey.single.map(step => ({ ...step, kind: "single" as const })), ...journey.ao5.map(step => ({ ...step, kind: "ao5" as const }))]
      .filter(step => step.gain !== null)
      .sort((a, b) => b.time - a.time)
      .slice(0, 3)
    : [];
  return (
    <section aria-label={t("history.records.title")} className={cn("flex min-w-0 flex-col rounded-card bg-surface p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p data-tile-title className="m-0 text-xs font-semibold text-muted">{t("history.records.title")}</p>
        {journey ? (
          <div className="flex items-center gap-4 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full bg-primary/40" aria-hidden="true" />
              single
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1 w-4 rounded-full bg-primary" aria-hidden="true" />
              ao5
            </span>
          </div>
        ) : null}
      </div>
      {journey && data.length > 1 ? (
        <>
          <p className="m-0 mt-1 text-sm text-ink">
            {t("history.records.summary", { single: Math.max(0, journey.single.length - 1), ao5: Math.max(0, journey.ao5.length - 1) })}
          </p>
          <div className="mt-3 h-36 sm:h-40" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart accessibilityLayer={false} data={data} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
                <XAxis dataKey="time" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={day} axisLine={false} tickLine={false} minTickGap={24} tick={{ fontSize: 12, fill: "var(--muted)" }} />
                <YAxis tickFormatter={axisSeconds} axisLine={false} tickLine={false} width={56} domain={["auto", "auto"]} tick={{ fontSize: 12, fill: "var(--muted)" }} />
                <Tooltip
                  cursor={{ stroke: "var(--surface-3)", strokeWidth: 1 }}
                  contentStyle={{ background: "var(--surface-2)", border: "none", borderRadius: 14, boxShadow: "none", color: "var(--ink)" }}
                  labelFormatter={value => day(Number(value))}
                  formatter={(value, name) => [`${Number(value).toFixed(2)}s`, String(name)]}
                />
                <Line type="stepAfter" dataKey="single" stroke="var(--primary)" strokeOpacity={0.45} strokeWidth={1.5} dot={{ r: 2.5, fill: "var(--primary)", fillOpacity: 0.5, strokeWidth: 0 }} connectNulls isAnimationActive={false} />
                <Line type="stepAfter" dataKey="ao5" stroke="var(--primary)" strokeWidth={2.5} dot={{ r: 3, fill: "var(--primary)", strokeWidth: 0 }} connectNulls isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {latest.length ? (
            <ul className="m-0 mt-3 flex list-none flex-col gap-1 p-0 text-sm">
              {latest.map(step => (
                <li key={`${step.kind}-${step.time}`} className="flex items-baseline justify-between gap-3">
                  <span className="text-muted">{t("history.records.when", { date: day(step.time), kind: step.kind })}</span>
                  <span className="tabular-nums text-ink">
                    <b>{short(step.value)}</b> <span className="text-xs text-muted">{t("history.records.gain", { time: ((step.gain ?? 0) / 1000).toFixed(2) })}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : (
        <p className="m-0 mt-2 text-sm text-muted">{t(journey ? "history.records.needMore" : "history.records.pickEvent")}</p>
      )}
    </section>
  );
}
