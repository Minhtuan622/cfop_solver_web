import { useQuery } from "@tanstack/react-query";
import { useLocation, useRoute } from "wouter";
import { PROVINCE_ABROAD, provinceName } from "@shared/provinces";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Lock } from "@/components/ui/Icon";
import { EmptyState, SectionCard, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { communityChatHref, FeedList, MessageButton, openChat, PersonAvatar, RelationshipActions, useChatDock } from "@/features/community";
import { errorMessage } from "@/lib/apiError";
import { requestSignIn } from "@/lib/signInRequest";
import { useTRPC } from "@/lib/trpc";

function isNotFound(error: unknown) {
  return (error as { data?: { code?: unknown } } | null)?.data?.code === "NOT_FOUND";
}

export default function CommunityProfile() {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const [, setLocation] = useLocation();
  const chatDock = useChatDock();
  const [, params] = useRoute("/community/u/:accountId");
  const accountId = Number(params?.accountId);
  const valid = Number.isInteger(accountId) && accountId > 0;
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const profile = useQuery(trpc.social.profile.queryOptions({ accountId }, { enabled: valid, retry: false, staleTime: 15_000 }));
  const signedIn = Boolean(account.data);

  if (!valid || (profile.isError && isNotFound(profile.error))) {
    return (
      <div className={pageContainerClass("default")}>
        <EmptyState title={t("community.profile.notFoundTitle")} description={t("community.profile.notFoundDetail")} />
      </div>
    );
  }
  if (profile.isError) {
    return (
      <div className={pageContainerClass("default")}>
        <StatusFeedback tone="danger" onRetry={() => void profile.refetch()}>{errorMessage(profile.error, t)}</StatusFeedback>
      </div>
    );
  }
  if (!profile.data) {
    return (
      <div className={pageContainerClass("default")}>
        <EmptyState flat title={t("community.loading")} />
      </div>
    );
  }

  const person = profile.data;
  const relation = person.relation;
  const dateFormat = new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-US", { month: "long", year: "numeric" });

  return (
    <div className={pageContainerClass("default")}>
      <section className="flex flex-col items-center gap-3 pt-4 text-center sm:gap-4 sm:pt-8">
        <PersonAvatar name={person.displayName} url={person.avatarUrl} size="lg" />
        <div className="min-w-0">
          <h1 className="m-0 flex items-center justify-center gap-2 break-words font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {person.displayName}
            {person.isPrivate ? <Lock className="text-xl text-muted" aria-label={t("community.privateBadge")} /> : null}
          </h1>
          <div className="mt-2 flex flex-wrap justify-center gap-1.5">
            {person.self ? <Badge>{t("community.profile.self")}</Badge> : null}
            {relation.followsYou ? <Badge>{t("community.profile.followsYou")}</Badge> : null}
          </div>
        </div>
        {person.self ? null : signedIn ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <RelationshipActions full person={person} relation={relation} />
            {person.canMessage ? <MessageButton accountId={person.id} onOpen={id => (chatDock.available ? openChat(id) : setLocation(communityChatHref(id)))} /> : null}
          </div>
        ) : (
          <Button type="button" variant="primary" onClick={requestSignIn}>
            {t("community.profile.signInToFollow")}
          </Button>
        )}
      </section>

      {person.limited ? (
        <EmptyState
          className="mt-6 sm:mt-8"
          icon={<Lock />}
          title={t("community.profile.privateTitle")}
          description={
            relation.followPending
              ? t("community.profile.pendingDetail", { name: person.displayName })
              : t("community.profile.privateDetail", { name: person.displayName })
          }
        />
      ) : (
        <div className="mt-6 flex flex-col gap-4 sm:mt-8 sm:gap-6">
          <dl className="m-0 grid grid-cols-3 gap-2 rounded-card bg-surface p-4 text-center sm:p-6">
            {([
              ["followers", person.counts.followers],
              ["following", person.counts.following],
              ["friends", person.counts.friends],
            ] as const).map(([key, value]) => (
              <div key={key} className="flex flex-col-reverse gap-0.5">
                <dt className="text-xs text-muted">{t(`community.profile.${key}`)}</dt>
                <dd className="m-0 font-display text-2xl font-bold text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          <SectionCard>
            {person.bio ? <p className="m-0 mb-4 whitespace-pre-line text-sm text-ink">{person.bio}</p> : null}
            <dl className="m-0 grid gap-3 text-sm sm:grid-cols-3">
              {person.province ? (
                <div>
                  <dt className="text-xs text-muted">{t("community.profile.province")}</dt>
                  <dd className="m-0 font-medium text-ink">
                    {person.province === PROVINCE_ABROAD ? t("community.privacy.provinceAbroad") : provinceName(person.province)}
                  </dd>
                </div>
              ) : null}
              {person.wcaId ? (
                <div>
                  <dt className="text-xs text-muted">{t("community.profile.wcaId")}</dt>
                  <dd className="m-0 font-medium text-ink">{person.wcaId}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-xs text-muted">{t("community.profile.joined")}</dt>
                <dd className="m-0 font-medium text-ink">{dateFormat.format(new Date(person.createdAt))}</dd>
              </div>
            </dl>
          </SectionCard>
          <section aria-labelledby="community-profile-posts" className="flex flex-col gap-3 sm:gap-4">
            <h2 id="community-profile-posts" className="m-0 font-display text-xl font-bold text-ink">{t("feed.profile.title")}</h2>
            <FeedList source={{ kind: "account", accountId: person.id, self: person.self }} signedIn={signedIn} />
          </section>
        </div>
      )}
    </div>
  );
}
