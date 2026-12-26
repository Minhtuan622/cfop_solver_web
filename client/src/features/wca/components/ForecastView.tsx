import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Select } from "@/components/ui/Select";
import { SkeletonList } from "@/components/ui/StudioUI";
import { EmptyState } from "@/components/ui/StudioFeedback";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTRPC } from "@/lib/trpc";
import { readSolveHistory } from "@/lib/solveHistory";
import { readStoredSessions } from "@/lib/solveSessions";
import { useCloudStateVersion } from "@/lib/useCloudStateVersion";
import { wcaEventName } from "@/lib/wcaEvents";
import {
  FORECAST_MAX_AGE_DAYS,
  FORECAST_MIN_SOLVES,
  forecastEvents,
  formatChance,
  lowConfidence,
  practiceSample,
  simulateForecast,
  usualRound,
} from "../lib/forecast";
import { formatRoundTime } from "../lib/myCompetitions";
import { formatWcaRecordValue } from "../lib/wcaRecords";

const SLOWDOWNS = ["0", "5", "10", "15"] as const;

function Tile({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="min-w-0 rounded-lg bg-surface-2 px-4 py-3">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="m-0 mt-1 break-words font-display text-2xl font-bold tabular-nums text-ink">
        {value}
      </dd>
      {detail ? (
        <dd className="m-0 mt-0.5 text-xs text-muted">{detail}</dd>
      ) : null}
    </div>
  );
}

/** Ước tính vòng 1 của một giải sắp thi từ các lượt luyện lưu trên máy. */
export function ForecastView({
  competitionId,
  eventIds,
}: {
  competitionId: string;
  eventIds: readonly string[];
}) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const cloudVersion = useCloudStateVersion();
  const profile = useQuery(
    trpc.cfopAccount.wca.profile.queryOptions(undefined, {
      staleTime: 10 * 60 * 1000,
      retry: false,
    })
  );
  const wcaId = profile.data?.wcaId ?? null;
  const mine = useQuery(
    trpc.cfopAccount.wca.competitionDetail.queryOptions(
      { id: competitionId },
      { enabled: Boolean(wcaId), staleTime: 5 * 60 * 1000, retry: false }
    )
  );
  const registered = mine.data?.registeredEventIds ?? null;

  const samples = useMemo(() => {
    const entries = readSolveHistory();
    const sessions = readStoredSessions();
    const now = Date.now();
    return new Map(
      forecastEvents(eventIds).map((id): [string, (number | null)[]] => [
        id,
        practiceSample(entries, sessions, id, now),
      ])
    );
    // cloudVersion: đọc lại lịch sử khi đồng bộ vừa kéo dữ liệu về.
  }, [eventIds, cloudVersion]);

  // Nội dung đã đăng ký đứng trước, rồi tới nội dung luyện nhiều hơn.
  const events = [...samples.keys()].sort((left, right) => {
    const rank = (id: string) =>
      (registered?.includes(id) ? 2 : 0) +
      ((samples.get(id)?.length ?? 0) >= FORECAST_MIN_SOLVES ? 1 : 0);
    return rank(right) - rank(left);
  });
  const [picked, setPicked] = useState<string | null>(null);
  const eventId = picked && samples.has(picked) ? picked : (events[0] ?? "");
  const [slowdown, setSlowdown] = useState<(typeof SLOWDOWNS)[number]>("5");
  const sample = samples.get(eventId) ?? [];
  const enough = sample.length >= FORECAST_MIN_SOLVES;

  const rounds = useQuery(
    trpc.wca.competitionRounds.queryOptions(
      { id: competitionId },
      { enabled: Boolean(eventId), staleTime: 10 * 60 * 1000, retry: false }
    )
  );
  const psych = useQuery(
    trpc.wca.psychSheet.queryOptions(
      { id: competitionId, eventId },
      {
        enabled: Boolean(eventId) && enough,
        staleTime: 10 * 60 * 1000,
        retry: false,
      }
    )
  );

  const published = rounds.data
    ?.filter(round => round.eventId === eventId)
    .sort((left, right) => left.round - right.round)[0];
  const round = published ?? usualRound(eventId);
  const record = profile.data?.personalRecords.find(
    item => item.eventId === eventId
  );
  const pbSingle = record?.singleCentiseconds ?? null;
  const pbAverage = record?.averageCentiseconds ?? null;
  const rankBy = psych.data?.sortBy === "single" ? "single" : "average";

  const forecast = rounds.isLoading
    ? null
    : simulateForecast({
        sample,
        round,
        slowdown: Number(slowdown) / 100,
        pbSingle,
        pbAverage,
        rivals:
          psych.data?.rows
            .filter(row => !wcaId || row.wcaId !== wcaId)
            .map(row => row[rankBy].best) ?? null,
        rankBy,
      });

  if (events.length === 0)
    return <EmptyState compact title={t("wcax.fc.noEvents")} />;

  const hasAverage = round.format === "a" || round.format === "m";
  const time = (value: number | null, field: "single" | "average") =>
    value === null ? "—" : formatWcaRecordValue(eventId, field, value);
  // Trung vị rơi vào DNF thì nói là DNF, không để trống giữa câu.
  const usualSingle =
    forecast?.typicalSingle == null
      ? "DNF"
      : time(forecast.typicalSingle, "single");
  const pbTile = (
    field: "single" | "average",
    pb: number | null,
    chance: number | null
  ) => (
    <Tile
      label={t(field === "single" ? "wcax.fc.pbSingle" : "wcax.fc.pbAverage")}
      value={chance === null ? "—" : formatChance(chance)}
      detail={
        !wcaId
          ? t("wcax.fc.needWca")
          : pb === null
            ? t("wcax.fc.noPb")
            : t("wcax.fc.pbNow", {
                time: formatWcaRecordValue(eventId, field, pb),
              })
      }
    />
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select
          value={eventId}
          onChange={event => setPicked(event.target.value)}
          aria-label={t("wcax.event")}
          className="w-full sm:w-64"
        >
          {events.map(id => (
            <option key={id} value={id}>
              {wcaEventName(id, language)}
            </option>
          ))}
        </Select>
        <Select
          value={slowdown}
          onChange={event =>
            setSlowdown(event.target.value as (typeof SLOWDOWNS)[number])
          }
          aria-label={t("wcax.fc.slowdown")}
          className="w-full sm:w-72"
        >
          {SLOWDOWNS.map(value => (
            <option key={value} value={value}>
              {value === "0"
                ? t("wcax.fc.slowdownNone")
                : t("wcax.fc.slowdownBy", { percent: value })}
            </option>
          ))}
        </Select>
      </div>

      {!enough ? (
        <EmptyState
          compact
          title={t("wcax.fc.notEnough")}
          description={t("wcax.fc.notEnoughBody", {
            min: FORECAST_MIN_SOLVES,
            days: FORECAST_MAX_AGE_DAYS,
            count: sample.length,
          })}
        />
      ) : !forecast || psych.isLoading ? (
        <SkeletonList rows={3} label={t("wcax.loading")} />
      ) : (
        <>
          <dl className="m-0 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Tile
              label={t("wcax.fc.cutoff")}
              value={
                forecast.passCutoff === null
                  ? "—"
                  : formatChance(forecast.passCutoff)
              }
              detail={
                round.cutoff
                  ? t("wca.mine.cutoffValue", {
                      time: formatRoundTime(eventId, round.cutoff.centiseconds),
                      count: round.cutoff.attempts,
                    })
                  : t(published ? "wcax.fc.noCutoff" : "wcax.fc.noRounds")
              }
            />
            {pbTile("single", pbSingle, forecast.singlePb)}
            {hasAverage
              ? pbTile("average", pbAverage, forecast.averagePb)
              : null}
            <Tile
              label={t("wcax.fc.rank")}
              value={
                forecast.rank
                  ? forecast.rank.high === forecast.rank.low
                    ? `#${forecast.rank.mid}`
                    : `#${forecast.rank.high}–${forecast.rank.low}`
                  : "—"
              }
              detail={
                forecast.rank
                  ? t("wcax.fc.rankOf", { total: forecast.rank.total })
                  : t("wcax.fc.noRank")
              }
            />
          </dl>
          <p className="m-0 text-sm text-ink">
            {!hasAverage
              ? t("wcax.fc.typicalSingle", {
                  single: usualSingle,
                })
              : forecast.typicalAverage === null
                ? t("wcax.fc.typicalNoAverage", {
                    single: usualSingle,
                  })
                : (forecast.validAverage ?? 1) > 0.99
                  ? t("wcax.fc.typical", {
                      average: time(forecast.typicalAverage, "average"),
                      single: usualSingle,
                    })
                  : t("wcax.fc.typicalIfAverage", {
                      chance: formatChance(forecast.validAverage ?? 0),
                      average: time(forecast.typicalAverage, "average"),
                      single: usualSingle,
                    })}
          </p>
          {lowConfidence(forecast, sample.length) ? (
            <p className="m-0 rounded-lg bg-warning-soft px-3 py-2 text-sm text-ink">
              {t("wcax.fc.lowConfidence")}
            </p>
          ) : null}
          <p className="m-0 text-xs text-muted">
            {t("wcax.fc.note", {
              count: sample.length,
              valid: forecast.validSample,
            })}
            {published ? "" : ` ${t("wcax.fc.usualFormat")}`}
          </p>
        </>
      )}
    </div>
  );
}
