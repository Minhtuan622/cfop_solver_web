import { useState } from "react";
import { Link } from "wouter";
import { Select } from "@/components/ui/Select";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { LEADERBOARD_EVENTS, type LeaderboardEventId, type LeaderboardType } from "@shared/personalBests";
import { feedEventLabel, feedTime } from "../lib/feedFormat";
import type { SocialPerson } from "../lib/useSocialActions";
import { PersonAvatar } from "./PersonAvatar";
import { communityProfileHref } from "./PersonRow";

export type RankingRow = { rank: number; person: SocialPerson; valueMs: number; isMe: boolean };

export function useLeaderboardFilter() {
  const [eventId, setEventId] = useState<LeaderboardEventId>("333");
  const [type, setType] = useState<LeaderboardType>("single");
  return { eventId, setEventId, type, setType };
}

/** Hai ô chọn nội dung và Single/Ao5 trên đầu bảng xếp hạng. */
export function LeaderboardFilters({ idPrefix, filter }: { idPrefix: string; filter: ReturnType<typeof useLeaderboardFilter> }) {
  const { language, t } = useLanguage();
  return (
    <div className="flex gap-2">
      <label htmlFor={`${idPrefix}-event`} className="sr-only">{t("friends.board.event")}</label>
      <Select id={`${idPrefix}-event`} className="min-w-0 flex-1" value={filter.eventId} onChange={event => filter.setEventId(event.target.value as LeaderboardEventId)}>
        {LEADERBOARD_EVENTS.map(id => <option key={id} value={id}>{feedEventLabel(id, language)}</option>)}
      </Select>
      <label htmlFor={`${idPrefix}-type`} className="sr-only">{t("friends.board.type")}</label>
      <Select id={`${idPrefix}-type`} className="w-28 shrink-0" value={filter.type} onChange={event => filter.setType(event.target.value as LeaderboardType)}>
        <option value="single">{t("friends.board.single")}</option>
        <option value="average">{t("friends.board.average")}</option>
      </Select>
    </div>
  );
}

/** Danh sách hạng: số hạng, ảnh, tên (bấm vào mở trang cá nhân) và thời gian; dòng của mình được tô nền. */
export function RankingList({ rows, label }: { rows: RankingRow[]; label: string }) {
  const { t } = useLanguage();
  return (
    <ol className="m-0 flex list-none flex-col p-0" aria-label={label}>
      {rows.map(row => (
        <li key={row.person.id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-2 py-2", row.isMe && "bg-surface-2")}>
          <span className="w-6 shrink-0 text-center text-sm font-semibold tabular-nums text-muted">{row.rank}</span>
          <Link href={communityProfileHref(row.person.id)} className="flex min-w-0 flex-1 basis-28 items-center gap-3 rounded-xl">
            <PersonAvatar name={row.person.displayName} url={row.person.avatarUrl} />
            <span className="truncate text-sm font-semibold text-ink">{row.isMe ? t("friends.board.you") : row.person.displayName}</span>
          </Link>
          <span className="ml-auto shrink-0 text-sm font-semibold tabular-nums text-ink">{feedTime(row.valueMs)}</span>
        </li>
      ))}
    </ol>
  );
}
