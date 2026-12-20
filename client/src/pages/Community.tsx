import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useRoute } from "wouter";
import { Button } from "@/components/ui/Button";
import { Users } from "@/components/ui/Icon";
import { EmptyState, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  ConversationList,
  ExploreFeed,
  FeedComposer,
  FeedList,
  FriendsLeaderboard,
  FriendsPanel,
  GroupsPanel,
  RoomInvites,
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
            <div className="mx-auto grid max-w-2xl gap-4 sm:gap-6 lg:max-w-5xl lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
              <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
                <RoomInvites className="lg:hidden" />
                <FeedComposer />
                <FeedList source={{ kind: "home" }} signedIn />
              </div>
              {/* Máy tính: cột phải như bản mẫu. Điện thoại xem bảng xếp hạng ở tab Bạn bè. */}
              <aside className="hidden min-w-0 flex-col gap-4 lg:sticky lg:top-24 lg:flex">
                <RoomInvites />
                <TrendingTags />
                <FriendsLeaderboard />
              </aside>
            </div>
          ) : <SignInPrompt />
        ) : null}
        {tab === "explore" ? (
          <ExploreFeed signedIn={signedIn} />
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
            <div className="mx-auto max-w-2xl">
              <FeedList source={{ kind: "saved" }} signedIn />
            </div>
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
