import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useRoute } from "wouter";
import { Button } from "@/components/ui/Button";
import { Users } from "@/components/ui/Icon";
import { EmptyState, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  CommunityColumns,
  ConversationList,
  ExploreFeed,
  FeedComposer,
  FeedList,
  FriendsLeaderboard,
  FriendsPanel,
  GroupsPanel,
  MyCommunityCard,
  RoomInvites,
  TopPosts,
  TrendingTags,
  communityTabFromPath,
  communityTabHref,
  legacyCommunityTab,
  type CommunityTab,
  useChatEvents,
} from "@/features/community";
import { requestSignIn } from "@/lib/signInRequest";
import { useTRPC } from "@/lib/trpc";

function SignInPrompt() {
  const { t } = useLanguage();
  return (
    <EmptyState
      icon={<Users />}
      title={t("community.signIn.title")}
      description={t("community.signIn.detail")}
      action={
        <Button type="button" variant="primary" onClick={requestSignIn}>
          {t("community.signIn.action")}
        </Button>
      }
    />
  );
}

/** Cột phải của bảng tin trên màn hình rộng: bài nổi bật tuần này và vài hashtag đang được nhắc nhiều. */
function FeedRail() {
  return (
    <>
      <TopPosts variant="rail" />
      <TrendingTags limit={6} />
    </>
  );
}

/**
 * Một mục của Cộng đồng, chọn bằng đường dẫn (/community, /community/explore, …). Các mục mở từ menu
 * Cộng đồng trên navbar (máy tính) hay bấm lại tab Cộng đồng ở thanh dưới (điện thoại), nên trang không cần hàng tab.
 */
function CommunitySection({ tab, signedIn }: { tab: CommunityTab; signedIn: boolean }) {
  const live = useChatEvents(signedIn);
  return (
    <section>
      <div>
        {tab === "feed" ? (
          signedIn ? (
            // Cột giữa như Threads: lời mời vào phòng (nếu có), ô viết bài và bài viết. Màn hình rộng có thêm
            // thẻ của mình bên trái, bài nổi bật và hashtag bên phải, đứng yên khi cuộn như X.
            <CommunityColumns left={<MyCommunityCard />} right={<FeedRail />}>
              <RoomInvites compact />
              <FeedComposer />
              <FeedList source={{ kind: "home" }} signedIn />
            </CommunityColumns>
          ) : <SignInPrompt />
        ) : null}
        {tab === "explore" ? (
          <CommunityColumns left={signedIn ? <MyCommunityCard /> : undefined} right={<TrendingTags limit={8} />}>
            <ExploreFeed signedIn={signedIn} />
          </CommunityColumns>
        ) : null}
        {tab === "friends" ? (
          signedIn ? (
            <div className="flex flex-col gap-4 sm:gap-6">
              <RoomInvites />
              <FriendsPanel leaderboard={<FriendsLeaderboard />} />
            </div>
          ) : <SignInPrompt />
        ) : null}
        {tab === "groups" ? (signedIn ? <GroupsPanel /> : <SignInPrompt />) : null}
        {tab === "messages" ? (signedIn ? <ConversationList live={live} /> : <SignInPrompt />) : null}
        {tab === "saved" ? (
          signedIn ? (
            <CommunityColumns left={<MyCommunityCard />} right={<FeedRail />}>
              <FeedList source={{ kind: "saved" }} signedIn />
            </CommunityColumns>
          ) : <SignInPrompt />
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
  // Đường dẫn cũ dạng /community?tab=… (thông báo, liên kết đã chia sẻ) chuyển sang đường dẫn mới.
  useEffect(() => {
    const old = legacyCommunityTab(window.location.search);
    if (old) setLocation(communityTabHref(old), { replace: true });
  }, [setLocation]);
  if (params?.section && !tab) {
    return (
      <div className={pageContainerClass("default")}>
        <EmptyState title={t("community.profile.notFoundTitle")} />
      </div>
    );
  }

  return (
    <div className={pageContainerClass("wide")}>
      <h1 className="sr-only">{t(`community.tab.${tab ?? "feed"}`)}</h1>
      {account.isPending ? (
        <EmptyState flat title={t("community.loading")} />
      ) : (
        <CommunitySection tab={tab ?? "feed"} signedIn={signedIn} />
      )}
    </div>
  );
}
