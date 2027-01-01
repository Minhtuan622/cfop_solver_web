import { Fragment, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { communityTabHref } from "../lib/communityTabs";
import type { RailWidget } from "../lib/communityLayout";
import { TopPosts } from "./FeedList";
import { TrendingTags } from "./FeedTags";
import { communityGroupHref, GroupAvatar } from "./Groups";
import { PersonAvatar } from "./PersonAvatar";
import { communityProfileHref } from "./PersonRow";

const RAIL_GROUPS = 5;

const COLUMN_CLASS = {
  normal: {
    both: "lg:max-w-none lg:grid-cols-[minmax(0,36rem)_18rem] lg:justify-center xl:grid-cols-[16rem_minmax(0,36rem)_18rem]",
    right: "lg:max-w-none lg:grid-cols-[minmax(0,36rem)_18rem] lg:justify-center",
    left: "lg:max-w-none lg:grid-cols-[16rem_minmax(0,36rem)] lg:justify-center",
    none: "",
  },
  wide: {
    both: "lg:max-w-none lg:grid-cols-[minmax(0,42rem)_18rem] lg:justify-center xl:grid-cols-[16rem_minmax(0,42rem)_18rem]",
    right: "lg:max-w-none lg:grid-cols-[minmax(0,42rem)_18rem] lg:justify-center",
    left: "lg:max-w-none lg:grid-cols-[16rem_minmax(0,42rem)] lg:justify-center",
    none: "",
  },
} as const;

/**
 * Bảng tin trên màn hình rộng chia ba cột như X: cột bài ở giữa giữ độ rộng đọc thoải mái,
 * hai cột mỏng hai bên đứng yên khi cuộn. Có cả hai bên thì màn hình vừa chỉ còn cột phải,
 * điện thoại chỉ còn cột giữa. Người dùng chọn cột bài vừa hay rộng và khung nào nằm bên nào.
 */
export function CommunityColumns({
  left,
  right,
  width = "normal",
  children,
}: {
  left?: ReactNode;
  right?: ReactNode;
  width?: "normal" | "wide";
  children: ReactNode;
}) {
  const sides = left && right ? "both" : right ? "right" : left ? "left" : "none";
  return (
    <div className={cn("mx-auto grid w-full gap-6", width === "wide" ? "max-w-2xl" : "max-w-xl", COLUMN_CLASS[width][sides])}>
      {left ? (
        <aside className={sides === "both" ? "hidden xl:block" : "hidden lg:block"}>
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

/** Khung chắc chắn không có gì để hiện, để bỏ hẳn cột trống thay vì đẩy cột bài lệch sang một bên. */
export function useEmptyRailWidgets(signedIn: boolean): RailWidget[] {
  const trpc = useTRPC();
  const top = useQuery(trpc.feed.top.queryOptions(undefined, { staleTime: 5 * 60_000 }));
  const tags = useQuery(trpc.feed.trendingTags.queryOptions(undefined, { staleTime: 5 * 60_000 }));
  const groups = useQuery(trpc.groups.mine.queryOptions(undefined, { staleTime: 60_000, enabled: signedIn }));
  const empty: RailWidget[] = [];
  if (top.data?.posts.length === 0) empty.push("top");
  if (tags.data?.tags.length === 0) empty.push("tags");
  if (groups.data?.length === 0) empty.push("groups");
  return empty;
}

/** Vẽ các khung của một bên theo thứ tự người dùng xếp; không còn khung nào thì trả về rỗng để bỏ hẳn cột đó. */
export function railContent(ids: readonly RailWidget[]) {
  if (!ids.length) return undefined;
  return (
    <>
      {ids.map(id => (
        <Fragment key={id}>
          {id === "me" ? <MyCommunityCard /> : null}
          {id === "groups" ? <MyGroupsCard /> : null}
          {id === "top" ? <TopPosts variant="rail" /> : null}
          {id === "tags" ? <TrendingTags limit={6} /> : null}
        </Fragment>
      ))}
    </>
  );
}

/** Thẻ của mình: ảnh, tên, số bạn bè và người theo dõi, lời mời kết bạn đang chờ. */
export function MyCommunityCard() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const me = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const overview = useQuery(trpc.social.overview.queryOptions(undefined, { staleTime: 30_000, enabled: Boolean(me.data) }));
  if (!me.data) return null;
  const counts = overview.data
    ? [
        { key: "friends", value: overview.data.friends.length, label: t("community.profile.friends") },
        { key: "followers", value: overview.data.followers.length, label: t("community.profile.followers") },
        { key: "following", value: overview.data.following.length, label: t("community.profile.following") },
      ]
    : [];
  const requests = overview.data?.incomingFriendRequests.length ?? 0;
  return (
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
  );
}

/** Vài nhóm của mình, bấm vào mở trang nhóm. Chưa vào nhóm nào thì ẩn. */
export function MyGroupsCard() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const me = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const groups = useQuery(trpc.groups.mine.queryOptions(undefined, { staleTime: 60_000, enabled: Boolean(me.data) }));
  const mine = (groups.data ?? []).slice(0, RAIL_GROUPS);
  if (!mine.length) return null;
  return (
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
  );
}
