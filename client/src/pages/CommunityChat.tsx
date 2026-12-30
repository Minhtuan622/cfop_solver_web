import { useQuery } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { MessageCircle } from "@/components/ui/Icon";
import { EmptyState, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { OfflineNotice } from "@/components/ui/StudioFeedback";
import { useLanguage } from "@/contexts/LanguageContext";
import { ChatThread, SignInPrompt, useChatEvents } from "@/features/community";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";

export default function CommunityChat() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [, params] = useRoute("/community/chat/:conversationId");
  const conversationId = Number(params?.conversationId);
  const valid = Number.isInteger(conversationId) && conversationId > 0;
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const signedIn = Boolean(account.data);
  const live = useChatEvents(signedIn && valid);

  return (
    <div className={pageContainerClass("default")}>
      <h1 className="sr-only">{t("community.tab.messages")}</h1>
      {!valid ? (
        <EmptyState icon={<MessageCircle />} title={t("chat.thread.notFoundTitle")} description={t("chat.thread.notFoundDetail")} />
      ) : account.isPending && account.isPaused ? (
        <OfflineNotice />
      ) : account.isPending ? (
        <EmptyState flat title={t("community.loading")} />
      ) : account.isError && !account.data ? (
        <StatusFeedback tone="danger" onRetry={() => void account.refetch()}>{errorMessage(account.error, t)}</StatusFeedback>
      ) : !signedIn ? (
        <SignInPrompt purpose="messages" />
      ) : (
        <ChatThread conversationId={conversationId} live={live} />
      )}
    </div>
  );
}
