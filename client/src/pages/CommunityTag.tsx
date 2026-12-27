import { caseDiscussionByTag } from "@/features/cfop/lib/caseDiscussion";
import { Button } from "@/components/ui/Button";
import { requestSignIn } from "@/lib/signInRequest";
import { useQuery } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { FeedComposer, FeedList } from "@/features/community";
import { useTRPC } from "@/lib/trpc";
import { normalizeFeedTag } from "@shared/feed";

/** Mọi bài có một hashtag mà mình đọc được, mới nhất trước. */
export default function CommunityTag() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [, params] = useRoute("/community/tag/:tag");
  const tag = normalizeFeedTag(decodeURIComponent(params?.tag ?? ""));
  const topic = caseDiscussionByTag(tag);
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));

  return (
    <div className={pageContainerClass("default")}>
      <PageHeader title={topic ? t("feed.case.title", { case: topic.id }) : `#${tag}`} description={t(topic ? "feed.case.description" : "feed.tag.description")} compactOnMobile />
      <div className="mx-auto flex max-w-2xl flex-col gap-3">
        {topic && account.data ? <FeedComposer topicTag={topic.tag} /> : null}
        {topic && !account.data && !account.isPending ? <Button variant="secondary" className="min-h-11 self-start whitespace-normal" onClick={requestSignIn}>{t("feed.case.signIn")}</Button> : null}
        <FeedList source={{ kind: "tag", tag }} signedIn={Boolean(account.data)} />
      </div>
    </div>
  );
}
