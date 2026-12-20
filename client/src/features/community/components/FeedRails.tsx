import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { communityTabHref } from "../lib/communityTabs";
import { communityGroupHref, GroupAvatar } from "./Groups";
import { PersonAvatar } from "./PersonAvatar";
import { communityProfileHref } from "./PersonRow";

const RAIL_GROUPS = 5;

/**
 * Bảng tin trên màn hình rộng chia ba cột như X: cột bài ở giữa giữ nguyên độ rộng đọc thoải mái,
 * hai cột mỏng hai bên đứng yên khi cuộn. Màn hình vừa chỉ còn cột phải, điện thoại chỉ còn cột giữa.
 */
export function CommunityColumns({ left, right, children }: { left?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <div
      className={cn(
        "mx-auto grid w-full max-w-xl gap-6",
        right ? "lg:max-w-none lg:grid-cols-[minmax(0,36rem)_18rem] lg:justify-center" : null,
        left && right ? "xl:grid-cols-[16rem_minmax(0,36rem)_18rem]" : null,
      )}
    >
      {left ? (
        <aside className="hidden xl:block">
          <div className="sticky top-2 flex flex-col gap-3">{left}</div>
        </aside>
      ) : null}
      <div className="flex min-w-0 flex-col gap-3">{children}</div>
      {right ? (
        <aside className="hidden lg:block">
          <div className="sticky top-2 flex flex-col gap-3">{right}</div>
        </aside>
      ) : null}
    </div>
  );
}

/** Thẻ của mình ở cột trái: ảnh, tên, số bạn bè và người theo dõi, lời mời kết bạn đang chờ và vài nhóm của mình. */
export function MyCommunityCard() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const me = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const overview = useQuery(trpc.social.overview.queryOptions(undefined, { staleTime: 30_000, enabled: Boolean(me.data) }));
  const groups = useQuery(trpc.groups.mine.queryOptions(undefined, { staleTime: 60_000, enabled: Boolean(me.data) }));
  if (!me.data) return null;
  const counts = overview.data
    ? [
        { key: "friends", value: overview.data.friends.length, label: t("community.profile.friends") },
        { key: "followers", value: overview.data.followers.length, label: t("community.profile.followers") },
        { key: "following", value: overview.data.following.length, label: t("community.profile.following") },
      ]
    : [];
  const requests = overview.data?.incomingFriendRequests.length ?? 0;
  const mine = (groups.data ?? []).slice(0, RAIL_GROUPS);
  return (
    <>
      <section aria-label={me.data.displayName} className="flex flex-col gap-4 rounded-card bg-surface p-4">
        <Link href={communityProfileHref(me.data.id)} className="flex min-w-0 items-center gap-3 rounded-xl">
          <PersonAvatar name={me.data.displayName} url={me.data.avatarUrl ?? null} size="md" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-ink hover:underline">{me.data.displayName}</span>
            {me.data.wcaId ? <span className="block truncate text-xs text-muted">{me.data.wcaId}</span> : null}
          </span>
        </Link>
        {counts.length ? (
          <dl className="m-0 grid grid-cols-3 gap-2 text-center">
            {counts.map(item => (
              <div key={item.key} className="flex min-w-0 flex-col-reverse">
                <dt className="text-[11px] leading-tight text-muted">{item.label}</dt>
                <dd className="m-0 font-display text-lg font-bold tabular-nums text-ink">{item.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {requests ? (
          <Link
            href={communityTabHref("friends")}
            className="rounded-xl bg-primary-soft px-3 py-2 text-center text-sm font-semibold text-primary hover:underline"
          >
            {t("community.rail.requests", { count: requests })}
          </Link>
        ) : null}
      </section>
      {mine.length ? (
        <section aria-labelledby="rail-groups-title" className="flex flex-col gap-1 rounded-card bg-surface p-4">
          <h2 id="rail-groups-title" className="m-0 mb-1 text-sm font-semibold text-ink">{t("groups.mine.title")}</h2>
          <ul className="m-0 flex list-none flex-col p-0">
            {mine.map(group => (
              <li key={group.id}>
                <Link href={communityGroupHref(group.id)} className="-mx-2 flex min-w-0 items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-surface-2">
                  <GroupAvatar name={group.name} size="xs" />
                  <span className="min-w-0 truncate text-sm text-ink">{group.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
