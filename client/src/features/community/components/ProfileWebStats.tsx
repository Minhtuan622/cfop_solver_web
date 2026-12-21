import { useQuery } from "@tanstack/react-query";
import { Flame } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveTime } from "@/lib/solveHistory";
import { timerEventLabel, type TimerEventId } from "@/lib/timerEvents";
import { useTRPC } from "@/lib/trpc";

/** Số nội dung hiện trên trang cá nhân, để khối không dài quá cột trái. */
const MAX_EVENTS = 6;

function short(ms: number | null) {
  // 00:07.84 → 7.84, 01:05.40 → 1:05.40
  return ms === null ? "—" : formatSolveTime(ms).replace(/^00:0?/, "").replace(/^0(\d:)/, "$1");
}

/** Thành tích trên web của một hồ sơ: chuỗi Thử thách ngày và kỷ lục bấm giờ đã đồng bộ. Không được xem thì không hiện gì. */
export function ProfileWebStats({ accountId }: { accountId: number }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const stats = useQuery(trpc.social.stats.queryOptions({ accountId }, { staleTime: 60_000, retry: false }));
  const data = stats.data;
  if (!data || (!data.bests.length && !data.daily.totalDays)) return null;
  return (
    <section aria-labelledby="community-profile-web" className="mt-2">
      <h2 id="community-profile-web" className="mb-3 mt-0 px-1 text-base font-semibold tracking-tight text-ink">{t("community.profile.webStats")}</h2>
      {data.daily.totalDays ? (
        <dl className="m-0 grid grid-cols-3 gap-2 rounded-panel bg-surface-2 p-3 text-center">
          {([
            ["streak", data.daily.streak],
            ["bestStreak", data.daily.bestStreak],
            ["dailyDays", data.daily.totalDays],
          ] as const).map(([key, value]) => (
            <div key={key} className="flex min-w-0 flex-col-reverse gap-0.5">
              <dt className="truncate text-xs text-muted">{t(`community.profile.${key}`)}</dt>
              <dd className="m-0 flex items-center justify-center gap-1 font-display text-xl font-bold tabular-nums text-ink">
                {key === "streak" && value > 0 ? <Flame className="text-base text-primary" aria-hidden="true" /> : null}
                {value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {data.bests.length ? (
        <table className="mt-2 w-full border-separate border-spacing-y-1 text-sm">
          <thead>
            <tr className="text-xs text-muted">
              <th scope="col" className="px-3 py-1 text-left font-medium">{t("community.profile.event")}</th>
              <th scope="col" className="px-3 py-1 text-right font-medium">{t("community.profile.single")}</th>
              <th scope="col" className="px-3 py-1 text-right font-medium">{t("community.profile.average")}</th>
            </tr>
          </thead>
          <tbody>
            {data.bests.slice(0, MAX_EVENTS).map(row => (
              <tr key={row.eventId} className="bg-surface-2">
                <th scope="row" className="rounded-l-panel px-3 py-2 text-left font-medium text-ink">{timerEventLabel(row.eventId as TimerEventId, language)}</th>
                <td className="px-3 py-2 text-right font-semibold tabular-nums text-ink">{short(row.singleMs)}</td>
                <td className="rounded-r-panel px-3 py-2 text-right tabular-nums text-ink">{short(row.averageMs)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </section>
  );
}
