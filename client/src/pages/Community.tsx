import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Users } from "@/components/ui/Icon";
import { EmptyState, PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { FriendsPanel } from "@/features/community";
import { requestSignIn } from "@/lib/signInRequest";
import { useTRPC } from "@/lib/trpc";

export default function Community() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));

  return (
    <div className={pageContainerClass("wide")}>
      <PageHeader title={t("community.title")} description={t("community.description")} compactOnMobile />
      {account.isPending ? (
        <EmptyState flat title={t("community.loading")} />
      ) : account.data ? (
        <FriendsPanel />
      ) : (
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
      )}
    </div>
  );
}
