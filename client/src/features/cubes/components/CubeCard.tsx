import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useLanguage } from "@/contexts/LanguageContext";
import { lastLogDay, type Cube, type CubeLogKind } from "@/lib/cubes";
import { formatShortSolveTime } from "@/lib/formatShortSolveTime";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { timerEventLabel } from "@/lib/timerEvents";
import { daysSince, solvesSince, type CubeEventStats } from "../lib/cubeStats";

const LOG_KINDS: CubeLogKind[] = ["lube", "tension"];

export function CubeCard({
  cube,
  stats,
  entries,
  active,
  onUse,
  onLog,
  onEdit,
}: {
  cube: Cube;
  stats: CubeEventStats[];
  entries: readonly SolveHistoryEntry[];
  active: boolean;
  onUse: () => void;
  onLog: () => void;
  onEdit: () => void;
}) {
  const { language, t } = useLanguage();
  const time = (value: number | null | undefined) => (value === undefined ? "–" : value === null ? "DNF" : formatShortSolveTime(value));
  const average = (key: string) => (key === "mo3" ? "Mo3" : key === "ao5" ? "Ao5" : "Ao12");
  const maintenance = (kind: CubeLogKind) => {
    const day = lastLogDay(cube, kind);
    if (!day) return t(`cubes.${kind}.never`);
    const days = daysSince(day);
    const when = days === 0 ? t("cubes.today") : t("cubes.daysAgo", { count: days });
    return t(`cubes.${kind}.last`, { when, solves: solvesSince(cube.id, day, entries) });
  };
  const careDays = LOG_KINDS.map(kind => lastLogDay(cube, kind)).filter(Boolean).sort();
  const careDay = careDays.at(-1);
  const careAge = careDay ? daysSince(careDay) : null;
  const lastCare = careAge === null
    ? t("cubes.care.never")
    : t("cubes.care.last", { when: careAge === 0 ? t("cubes.today") : t("cubes.daysAgo", { count: careAge }) });
  return (
    <Card as="article" padded className="flex min-w-0 flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="m-0 break-words text-lg font-semibold tracking-tight text-ink">{cube.name}</h3>
          {/* Loại, số lượt và lần bảo dưỡng gần nhất đứng ngay dưới tên để lướt nhanh giữa các con. */}
          <p className="m-0 flex flex-wrap gap-x-2 text-xs text-muted">
            <span>{timerEventLabel(cube.puzzle, language)}</span>
            <span>{t("cubes.solves", { count: stats.reduce((sum, item) => sum + item.count, 0) })}</span>
            <span>{lastCare}</span>
          </p>
        </div>
        {active ? (
          <Badge tone="primary">{t("cubes.active")}</Badge>
        ) : (
          <Button type="button" size="sm" variant="ghost" onClick={onUse}>
            {t("cubes.use")}
          </Button>
        )}
      </div>

      {stats.length ? (
        stats.map(item => (
          <div key={item.eventId} className="flex flex-col gap-1.5">
            {stats.length > 1 || item.eventId !== cube.puzzle ? (
              <p className="m-0 text-xs font-semibold text-muted">{timerEventLabel(item.eventId, language)}</p>
            ) : null}
            <dl className="m-0 grid grid-cols-3 gap-2">
              <div className="rounded-panel bg-surface-2 px-3 py-2">
                <dt className="text-xs text-muted">PB</dt>
                <dd className="m-0 font-mono text-base font-semibold text-ink">{time(item.single)}</dd>
                <dd className="m-0 text-xs text-muted">{t("cubes.count", { count: item.count })}</dd>
              </div>
              {item.averages.map(value => (
                <div key={value.key} className="rounded-panel bg-surface-2 px-3 py-2">
                  <dt className="text-xs text-muted">{average(value.key)}</dt>
                  <dd className="m-0 font-mono text-base font-semibold text-ink">{time(value.current)}</dd>
                  <dd className="m-0 text-xs text-muted">{t("cubes.best", { time: time(value.best) })}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))
      ) : (
        <p className="m-0 text-sm text-muted">{t("cubes.noSolves")}</p>
      )}

      <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm text-muted">
        {LOG_KINDS.map(kind => (
          <li key={kind}>{maintenance(kind)}</li>
        ))}
      </ul>

      <div className="mt-auto flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="secondary" className="bg-surface-2" onClick={onLog}>
          {t("cubes.log")}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onEdit}>
          {t("cubes.edit")}
        </Button>
      </div>
    </Card>
  );
}
