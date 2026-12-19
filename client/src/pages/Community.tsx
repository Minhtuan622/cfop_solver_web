import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Users } from "@/components/ui/Icon";
import { EmptyState, PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  COMMUNITY_TABS,
  ChatUnreadBadge,
  ConversationList,
  FeedComposer,
  FeedList,
  FriendsLeaderboard,
  FriendsPanel,
  GroupsPanel,
  RoomInvites,
  TrendingTags,
  initialCommunityTab,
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

function CommunityTabs({ signedIn }: { signedIn: boolean }) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<CommunityTab>(() => initialCommunityTab(window.location.search, signedIn));
  const live = useChatEvents(signedIn);
  // Trên điện thoại thanh tab cuộn ngang, nên kéo tab đang chọn vào tầm nhìn (vd. mở thẳng ?tab=messages).
  // Số chưa đọc tải xong sau làm tab rộng ra, nên kéo lại khi tab đổi cỡ lúc mới mở.
  useEffect(() => {
    const button = document.getElementById(`community-tab-${tab}`);
    if (!button) return;
    const list = button.parentElement;
    // Canh tab đang chọn vào giữa thanh tab, chỉ cuộn ngang thanh tab chứ không cuộn cả trang.
    const reveal = () => {
      if (!list) return;
      const box = list.getBoundingClientRect();
      const own = button.getBoundingClientRect();
      list.scrollTo({ left: list.scrollLeft + own.left - box.left - (box.width - own.width) / 2 });
    };
    reveal();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(reveal);
    observer.observe(button);
    if (list) observer.observe(list);
    // Chỉ kéo lúc mới mở trang, để về sau trang không tự nhảy khi số chưa đọc thay đổi.
    const stop = window.setTimeout(() => observer.disconnect(), 3000);
    return () => {
      window.clearTimeout(stop);
      observer.disconnect();
    };
  }, [tab]);
  const pick = (next: CommunityTab) => {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  };
  return (
    <section>
      <div role="tablist" aria-label={t("community.tabs")} className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1 sm:justify-center [scrollbar-width:none] [&>*]:shrink-0">
        {COMMUNITY_TABS.map(id => (
          <Button
            key={id}
            type="button"
            role="tab"
            id={`community-tab-${id}`}
            aria-selected={tab === id}
            aria-controls="community-tab-panel"
            variant={tab === id ? "selected" : "secondary"}
            size="sm"
            onClick={() => pick(id)}
          >
            {t(`community.tab.${id}`)}
            {id === "messages" && signedIn ? <ChatUnreadBadge live={live} /> : null}
          </Button>
        ))}
      </div>
      <div id="community-tab-panel" role="tabpanel" aria-labelledby={`community-tab-${tab}`}>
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
          <div className="mx-auto flex max-w-2xl flex-col gap-3 sm:gap-4">
            <TrendingTags layout="row" />
            <FeedList source={{ kind: "explore" }} signedIn={signedIn} />
          </div>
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
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));

  return (
    <div className={pageContainerClass("wide")}>
      <PageHeader title={t("community.title")} description={t("community.description")} compactOnMobile />
      {account.isPending ? (
        <EmptyState flat title={t("community.loading")} />
      ) : (
        <CommunityTabs signedIn={Boolean(account.data)} />
      )}
    </div>
  );
}
