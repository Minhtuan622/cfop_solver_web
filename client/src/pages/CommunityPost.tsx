import { useQuery } from "@tanstack/react-query";
import { Link, useRoute } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { Newspaper } from "@/components/ui/Icon";
import { EmptyState, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { OfflineNotice } from "@/components/ui/StudioFeedback";
import { useLanguage } from "@/contexts/LanguageContext";
import { FeedPost } from "@/features/community";
import { errorMessage, mustHide } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";

/** Một bài trên bảng tin, mở bằng đường dẫn chia sẻ, bình luận mở sẵn. */
export default function CommunityPost() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [, params] = useRoute("/community/p/:postId");
  const postId = Number(params?.postId);
  const valid = Number.isInteger(postId) && postId > 0;
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const post = useQuery(trpc.feed.post.queryOptions({ postId }, { enabled: valid, retry: false }));

  return (
    <div className={pageContainerClass("default")}>
      <h1 className="sr-only">{t("feed.post.pageTitle")}</h1>
      <div className="mx-auto max-w-xl">
        {!valid || post.error?.data?.code === "NOT_FOUND" ? (
          <EmptyState icon={<Newspaper />} title={t("feed.post.notFoundTitle")} description={t("feed.post.notFoundDetail")} action={<Link href="/community" className={buttonClass("soft")}>{t("feed.post.backToCommunity")}</Link>} />
        ) : mustHide(post) ? (
          <StatusFeedback tone="danger" onRetry={() => void post.refetch()}>{errorMessage(post.error, t)}</StatusFeedback>
        ) : (!post.data && post.isPaused) || (account.isPending && account.isPaused) ? (
          <OfflineNotice />
        ) : !post.data || account.isPending ? (
          <EmptyState flat title={t("community.loading")} />
        ) : (
          <FeedPost post={post.data} signedIn={Boolean(account.data)} openComments />
        )}
      </div>
    </div>
  );
}
