import { useQuery } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { FeedList } from "@/features/community";
import { useTRPC } from "@/lib/trpc";
import { normalizeFeedTag } from "@shared/feed";

/** Mọi bài có một hashtag mà mình đọc được, mới nhất trước. */
export default function CommunityTag() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [, params] = useRoute("/community/tag/:tag");
  const tag = normalizeFeedTag(decodeURIComponent(params?.tag ?? ""));
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));

  return (
    <div className={pageContainerClass("default")}>
      <PageHeader title={`#${tag}`} description={t("feed.tag.description")} compactOnMobile />
      <div className="mx-auto max-w-2xl">
        <FeedList source={{ kind: "tag", tag }} signedIn={Boolean(account.data)} />
      </div>
    </div>
  );
}
