import { wcaDiscussionId } from "@shared/wcaDiscussion";
import { caseDiscussionByTag } from "@/features/cfop/lib/caseDiscussion";
import { Button } from "@/components/ui/Button";
import { requestSignIn } from "@/lib/signInRequest";
import { useQuery } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { PageHeader, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { FeedComposer, FeedList } from "@/features/community";
import { useTRPC } from "@/lib/trpc";
import { normalizeFeedTag } from "@shared/feed";

/** Mọi bài có một hashtag mà mình đọc được, mới nhất trước. */
export default function CommunityTag() {
  const [, params] = useRoute("/community/tag/:tag");
  let raw = params?.tag ?? "";
  try { raw = decodeURIComponent(raw); } catch { /* malformed URL remains a generic tag */ }
  const tag = normalizeFeedTag(raw);
  const competitionId = wcaDiscussionId(tag);
  if (competitionId) return <CompetitionTag key={tag} tag={tag} competitionId={competitionId} />;
  return <TagContent tag={tag} />;
}

function CompetitionTag({ tag, competitionId }: { tag: string; competitionId: string }) {
  const trpc = useTRPC();
  const info = useQuery(trpc.wca.competitionInfo.queryOptions({ id: competitionId }, { staleTime: 5 * 60_000, retry: false }));
  const confirmed = !info.isError && !info.isPending && info.data?.id === competitionId;
  if (confirmed) return <TagContent tag={tag} competitionId={competitionId} />;
  // Chỉ mở ô viết khi WCA xác nhận đúng giải; trong lúc chờ hay lỗi thì nói rõ, và vẫn cho đọc bài.
  const missing = info.isError ? info.error?.data?.code === "NOT_FOUND" : !info.isPending;
  const status = missing ? "unknown" : info.isError ? "unchecked" : "checking";
  return (
    <TagContent
      tag={tag}
      check={{ status, onRetry: status === "unchecked" ? () => void info.refetch() : undefined }}
    />
  );
}

type CompetitionCheck = { status: "checking" | "unchecked" | "unknown"; onRetry?: () => void };

function TagContent({ tag, competitionId, check }: { tag: string; competitionId?: string; check?: CompetitionCheck }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const topic = caseDiscussionByTag(tag);
  const canDiscuss = Boolean(topic || competitionId);
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));

  return (
    <div className={pageContainerClass("default")}>
      <PageHeader title={competitionId ? t("feed.wcaDiscussion.title", { id: competitionId }) : topic ? t("feed.case.title", { case: topic.id }) : check && check.status !== "unknown" ? t("feed.wcaDiscussion.pendingTitle") : `#${tag}`} description={t(competitionId ? "feed.wcaDiscussion.description" : topic ? "feed.case.description" : "feed.tag.description")} compactOnMobile />
      <div className="mx-auto flex max-w-2xl flex-col gap-3">
        {check ? (
          <StatusFeedback tone={check.status === "unchecked" ? "warning" : "info"} onRetry={check.onRetry}>{t(`feed.wcaDiscussion.${check.status}`)}</StatusFeedback>
        ) : null}
        {canDiscuss && account.data ? <FeedComposer topicTag={tag} competitionId={competitionId} /> : null}
        {canDiscuss && !account.data && !account.isPending ? <Button variant="secondary" className="min-h-11 self-start whitespace-normal" onClick={requestSignIn}>{t("feed.case.signIn")}</Button> : null}
        <FeedList source={{ kind: "tag", tag }} signedIn={Boolean(account.data)} />
      </div>
    </div>
  );
}
