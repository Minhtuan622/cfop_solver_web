import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useLanguage } from "@/contexts/LanguageContext";
import type { SplitPhase } from "@/lib/solveHistory";
import type { HistoryTrendPoint } from "../lib/historyView";
import type { PhaseTrendRow } from "../lib/phaseTrend";
import { axisSeconds, day, type Point } from "../lib/recordAxis";

// Phần vẽ của ba biểu đồ Kết quả. Tách riêng để recharts chỉ tải khi có biểu đồ cần vẽ (xem lazyPlots.tsx).

const METRICS = ["Recognition", "Execution"] as const;
const lineKey = (phase: SplitPhase, metric: (typeof METRICS)[number]) =>
  `${phase.toLowerCase()}${metric}` as keyof PhaseTrendRow;

export function TrendPlot({ chart }: { chart: HistoryTrendPoint[] }) {
  const { t } = useLanguage();
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={chart} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <XAxis dataKey="solve" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "var(--muted)" }} />
        <YAxis
          tickFormatter={value => `${value}s`}
          axisLine={false}
          tickLine={false}
          width={48}
          domain={["auto", "auto"]}
          tick={{ fontSize: 12, fill: "var(--muted)" }}
        />
        <Tooltip
          cursor={{ stroke: "var(--surface-3)", strokeWidth: 1 }}
          contentStyle={{
            background: "var(--surface-2)",
            border: "none",
            borderRadius: 14,
            boxShadow: "none",
            color: "var(--ink)",
          }}
          labelFormatter={value => t("history.solveNumber", { number: String(value) })}
          formatter={(value, name) => [
            value === null || value === undefined ? "DNF" : `${value}s`,
            name === "ao5" ? "ao5" : t("history.timeLabel"),
          ]}
        />
        <Line
          type="monotone"
          dataKey="seconds"
          stroke="var(--primary)"
          strokeOpacity={0.55}
          strokeWidth={1.5}
          strokeDasharray="4 3"
          dot={{ r: 2.5, fill: "var(--primary)", fillOpacity: 0.45, strokeWidth: 0 }}
          activeDot={{ r: 4, strokeWidth: 0 }}
          connectNulls={false}
          isAnimationActive={false}
        />
        <Line
          type="monotone"
          dataKey="ao5"
          stroke="var(--primary)"
          strokeWidth={2.5}
          dot={false}
          activeDot={{ r: 4, strokeWidth: 0 }}
          connectNulls={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function PhasePlot({ rows, phase }: { rows: PhaseTrendRow[]; phase: SplitPhase }) {
  const { t } = useLanguage();
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart
        data={rows}
        margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
      >
        <XAxis
          dataKey="solve"
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 12, fill: "var(--muted)" }}
        />
        <YAxis
          tickFormatter={value => `${value}s`}
          axisLine={false}
          tickLine={false}
          width={56}
          domain={["auto", "auto"]}
          tick={{ fontSize: 12, fill: "var(--muted)" }}
        />
        <Tooltip
          cursor={{ stroke: "var(--surface-3)", strokeWidth: 1 }}
          contentStyle={{
            background: "var(--surface-2)",
            border: "none",
            borderRadius: 14,
            boxShadow: "none",
            color: "var(--ink)",
          }}
          labelFormatter={value =>
            t("history.solveNumber", { number: String(value) })
          }
          formatter={(value, name) => [
            value === null || value === undefined ? "—" : `${value}s`,
            name === "recognition"
              ? t("history.recognition")
              : t("history.execution"),
          ]}
        />
        <Line
          type="monotone"
          dataKey={lineKey(phase, "Recognition")}
          name="recognition"
          stroke="var(--chart-2)"
          strokeWidth={2}
          dot={false}
          connectNulls={false}
          isAnimationActive={false}
        />
        <Line
          type="monotone"
          dataKey={lineKey(phase, "Execution")}
          name="execution"
          stroke="var(--chart-1)"
          strokeWidth={2.5}
          dot={false}
          connectNulls={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function RecordPlot({ data }: { data: Point[] }) {
  return (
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
  );
}
