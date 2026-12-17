import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Users } from "@/components/ui/Icon";
import { EmptyState, PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  COMMUNITY_TABS,
  FeedComposer,
  FeedList,
  FriendsPanel,
  initialCommunityTab,
  type CommunityTab,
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
          </Button>
        ))}
      </div>
      <div id="community-tab-panel" role="tabpanel" aria-labelledby={`community-tab-${tab}`}>
        {tab === "feed" ? (
          signedIn ? (
            <div className="mx-auto flex max-w-2xl flex-col gap-3 sm:gap-4">
              <FeedComposer />
              <FeedList source={{ kind: "home" }} signedIn />
            </div>
          ) : <SignInPrompt />
        ) : null}
        {tab === "explore" ? (
          <div className="mx-auto max-w-2xl">
            <FeedList source={{ kind: "explore" }} signedIn={signedIn} />
          </div>
        ) : null}
        {tab === "friends" ? (signedIn ? <FriendsPanel /> : <SignInPrompt />) : null}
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
