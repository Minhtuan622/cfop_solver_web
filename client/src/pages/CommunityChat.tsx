import { useQuery } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { Button } from "@/components/ui/Button";
import { MessageCircle } from "@/components/ui/Icon";
import { EmptyState, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { ChatThread, useChatEvents } from "@/features/community";
import { requestSignIn } from "@/lib/signInRequest";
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
      ) : account.isPending ? (
        <EmptyState flat title={t("community.loading")} />
      ) : !signedIn ? (
        <EmptyState
          icon={<MessageCircle />}
          title={t("community.signIn.title")}
          description={t("community.signIn.detail")}
          action={<Button type="button" variant="primary" onClick={requestSignIn}>{t("community.signIn.action")}</Button>}
        />
      ) : (
        <ChatThread conversationId={conversationId} live={live} />
      )}
    </div>
  );
}
