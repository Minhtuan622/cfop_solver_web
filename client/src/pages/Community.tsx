import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Redirect, useLocation, useRoute, useSearch } from "wouter";
import { StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  CommunityColumns,
  CommunityLayoutDialog,
  ConversationList,
  ExploreFeed,
  FeedComposer,
  FeedList,
  FeedSkeleton,
  FriendsLeaderboard,
  FriendsPanel,
  GroupsPanel,
  HomeFeed,
  RoomInvites,
  SignInPrompt,
  railContent,
  railWidgets,
  type CommunityLayout,
  communityTabFromPath,
  communityTabHref,
  legacyCommunityTab,
  type CommunityTab,
  type RailWidget,
  useChatEvents,
  useCommunityLayout,
  useEmptyRailWidgets,
} from "@/features/community";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";

/**
 * Một mục của Cộng đồng, chọn bằng đường dẫn (/community, /community/explore, …). Các mục mở từ menu
 * Cộng đồng trên navbar (máy tính) hay bấm lại tab Cộng đồng ở thanh dưới (điện thoại), nên trang không cần hàng tab.
 */
function CommunitySection({ tab, signedIn, accountId, layout }: { tab: CommunityTab; signedIn: boolean; accountId: number | null; layout: CommunityLayout }) {
  const live = useChatEvents(signedIn);
  // Khung hai bên theo bố cục người dùng chọn. Khám phá đã có Nổi bật tuần này ở giữa nên bỏ khung đó.
  const empty = useEmptyRailWidgets(signedIn);
  const left = signedIn ? railContent(railWidgets(layout, "left", empty)) : undefined;
  const right = signedIn ? railContent(railWidgets(layout, "right", empty)) : undefined;
  const skip: RailWidget[] = [...(signedIn ? (["top"] as const) : (["top", "me", "groups"] as const)), ...empty];
  const exploreLeftIds = railWidgets(layout, "left", skip);
  const exploreRightIds = railWidgets(layout, "right", skip);
  const exploreLeft = railContent(exploreLeftIds);
  const exploreRight = railContent(exploreRightIds);
  // Hashtag đã nằm ở cột bên hiện từ màn hình vừa thì bỏ hàng hashtag trong Khám phá. Cột trái chỉ hiện ở màn hình
  // vừa khi bên phải trống.
  const tagsInRail = exploreRightIds.includes("tags") || (!exploreRightIds.length && exploreLeftIds.includes("tags"));
  return (
    <section>
      <div>
        {tab === "feed" ? (
          signedIn ? (
            // Cột giữa như Threads: lời mời vào phòng (nếu có), ô viết bài và bài viết. Màn hình rộng có thêm
            // thẻ của mình bên trái, bài nổi bật và hashtag bên phải, đứng yên khi cuộn như X.
            <CommunityColumns left={left} right={right} width={layout.width}>
              <RoomInvites compact />
              <FeedComposer />
              <HomeFeed />
            </CommunityColumns>
          ) : null
        ) : null}
        {tab === "explore" ? (
          <CommunityColumns left={exploreLeft} right={exploreRight} width={layout.width}>
            <ExploreFeed signedIn={signedIn} tagsInRail={tagsInRail} />
          </CommunityColumns>
        ) : null}
        {tab === "friends" ? (
          signedIn ? (
            <div className="flex flex-col gap-4 sm:gap-6">
              <RoomInvites />
              <FriendsPanel key={accountId} accountId={accountId} leaderboard={<FriendsLeaderboard />} />
            </div>
          ) : <SignInPrompt purpose="friends" />
        ) : null}
        {tab === "groups" ? (signedIn ? <GroupsPanel /> : <SignInPrompt purpose="groups" />) : null}
        {tab === "messages" ? (signedIn ? <ConversationList live={live} /> : <SignInPrompt purpose="messages" />) : null}
        {tab === "saved" ? (
          signedIn ? (
            <CommunityColumns left={left} right={right} width={layout.width}>
              <FeedList source={{ kind: "saved" }} signedIn />
            </CommunityColumns>
          ) : <SignInPrompt purpose="saved" />
        ) : null}
      </div>
    </section>
  );
}

export default function Community() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/community/:section");
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const signedIn = Boolean(account.data);
  const tab = communityTabFromPath(params?.section ?? null, signedIn);
  const [layout, saveLayout] = useCommunityLayout(account.data?.id ?? null);
  const [customizing, setCustomizing] = useState(false);
  // Mục Tuỳ chỉnh bố cục trong menu Cộng đồng mở /community?layout=1: mở bảng rồi bỏ phần ?layout khỏi đường dẫn.
  const search = useSearch();
  useEffect(() => {
    if (!new URLSearchParams(search).has("layout")) return;
    setCustomizing(true);
    setLocation(window.location.pathname, { replace: true });
  }, [search, setLocation]);
  // Đường dẫn cũ dạng /community?tab=… (thông báo, liên kết đã chia sẻ) chuyển sang đường dẫn mới.
  useEffect(() => {
    const old = legacyCommunityTab(window.location.search);
    if (old) setLocation(communityTabHref(old), { replace: true });
  }, [setLocation]);
  // Đường dẫn gõ sai hoặc đã cũ thì đưa về đúng chỗ, thay vì báo "không tìm thấy người này".
  if (params?.section && !tab) {
    return <Redirect to={communityTabHref(params.section === "chat" ? "messages" : "feed")} replace />;
  }

  return (
    <div className={pageContainerClass("wide")}>
      <h1 className="sr-only">{t(`community.tab.${tab ?? "feed"}`)}</h1>
      {account.isPending ? (
        <div className="mx-auto max-w-xl"><FeedSkeleton /></div>
      ) : account.isError && !account.data && tab !== "explore" ? (
        // Chưa biết đã đăng nhập hay chưa thì mời thử lại, không mời đăng nhập nhầm.
        <StatusFeedback tone="danger" onRetry={() => void account.refetch()}>{errorMessage(account.error, t)}</StatusFeedback>
      ) : (
        <CommunitySection tab={tab ?? "feed"} signedIn={signedIn} accountId={account.data?.id ?? null} layout={layout} />
      )}
      {customizing ? <CommunityLayoutDialog layout={layout} onChange={saveLayout} onClose={() => setCustomizing(false)} /> : null}
    </div>
  );
}
