import { useQuery } from "@tanstack/react-query";
import { Link, Redirect, useRoute } from "wouter";
import { PROVINCE_ABROAD, provinceName } from "@shared/provinces";
import { Button } from "@/components/ui/Button";
import { Calendar3, GeoAlt, Lock, Users } from "@/components/ui/Icon";
import { EmptyState, LoadingState, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { FeedList, MessageButton, PersonAvatar, ProfileWebStats, RelationshipActions } from "@/features/community";
import { ProfileIdentity, profileChipClass, WcaPrTiles } from "@/features/profile";
import { AwardBadges } from "@/features/awards";
import { PodiumBadges } from "@/features/podium";
import { errorMessage, mustHide } from "@/lib/apiError";
import { requestSignIn } from "@/lib/signInRequest";
import { useTRPC } from "@/lib/trpc";

/** "Bạn chung: Lan, Huy và 3 người khác" gọn trong một câu. */
function mutualSentence(names: string[], total: number, kind: "friends", t: ReturnType<typeof useLanguage>["t"]) {
  const shown = names.join(", ");
  const rest = total - names.length;
  return rest > 0
    ? t(`community.profile.mutual.${kind}More`, { names: shown, count: rest })
    : t(`community.profile.mutual.${kind}`, { names: shown });
}

function isNotFound(error: unknown) {
  return (error as { data?: { code?: unknown } } | null)?.data?.code === "NOT_FOUND";
}

/** Trang cá nhân của một thành viên, cùng bố cục với trang hồ sơ của mình: thẻ danh tính bên trái, bài viết bên phải. */
export default function CommunityProfile() {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const [, params] = useRoute("/community/u/:accountId");
  const accountId = Number(params?.accountId);
  const valid = Number.isInteger(accountId) && accountId > 0;
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const profile = useQuery(trpc.social.profile.queryOptions({ accountId }, { enabled: valid, retry: false, staleTime: 15_000 }));
  const wcaId = profile.data && !profile.data.limited ? profile.data.wcaId : null;
  const wca = useQuery(trpc.wca.person.queryOptions({ wcaId: wcaId ?? "" }, { enabled: Boolean(wcaId), staleTime: 10 * 60 * 1000, retry: false }));
  const signedIn = Boolean(account.data);

  // Trang cá nhân của chính mình là trang Hồ sơ: mọi liên kết tới tên mình đều mở về đó.
  if (valid && account.data?.id === accountId) return <Redirect to="/profile" replace />;
  if (!valid || (profile.isError && isNotFound(profile.error))) {
    return (
      <div className={pageContainerClass("default")}>
        <EmptyState heading title={t("community.profile.notFoundTitle")} description={t("community.profile.notFoundDetail")} />
      </div>
    );
  }
  if (mustHide(profile)) {
    return (
      <div className={pageContainerClass("default")}>
        <h1 className="sr-only">{t("account.profile")}</h1>
        <StatusFeedback tone="danger" onRetry={() => void profile.refetch()}>{errorMessage(profile.error, t)}</StatusFeedback>
      </div>
    );
  }
  if (!profile.data) {
    return (
      <div className={pageContainerClass("default")}>
        <LoadingState title={t("community.loading")} />
      </div>
    );
  }

  const person = profile.data;
  const relation = person.relation;
  // Tài khoản riêng tư chưa cho mình theo dõi thì chỉ có tên và ảnh.
  const details = person.limited ? null : person;
  const dateFormat = new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-US", { month: "long", year: "numeric" });

  return (
    <div className={pageContainerClass("wide", "grid items-start gap-4 lg:grid-cols-12 lg:gap-6 max-md:gap-3")}>
      <div className="min-w-0 rounded-card bg-surface p-5 sm:p-6 lg:sticky lg:top-24 lg:col-span-4 max-md:p-4 sticky-column">
        <section className="px-1 py-4 sm:py-8 max-md:py-0 md:max-lg:py-2">
          <div className="flex items-start justify-center max-md:items-center md:max-lg:items-center">
            <ProfileIdentity
              displayName={person.displayName}
              bio={details?.bio}
              avatarUrl={person.avatarUrl}
              titleAddon={person.isPrivate ? <Lock className="ml-2 inline-block align-middle text-xl text-muted" aria-label={t("community.privateBadge")} /> : null}
            />
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-2 max-md:justify-start md:max-lg:justify-start">
            {person.self ? <span className={`${profileChipClass} bg-primary-soft text-primary`}>{t("community.profile.self")}</span> : null}
            {relation.followsYou ? <span className={`${profileChipClass} bg-primary-soft text-primary`}>{t("community.profile.followsYou")}</span> : null}
            {details?.wcaId ? (
              <Link href={`/wca/persons/${details.wcaId}`} className={`${profileChipClass} bg-primary-soft text-primary hover:underline`}>
                {details.wcaId}
              </Link>
            ) : null}
            {details?.province ? (
              <span className={`${profileChipClass} bg-surface-2 text-muted`}>
                <GeoAlt className="text-sm" aria-hidden="true" />
                {details.province === PROVINCE_ABROAD ? t("community.privacy.provinceAbroad") : provinceName(details.province)}
              </span>
            ) : null}
            {details ? (
              <span className={`${profileChipClass} bg-surface-2 text-muted`}>
                <Calendar3 className="text-sm" aria-hidden="true" />
                {t("community.profile.joinedOn", { date: dateFormat.format(new Date(details.createdAt)) })}
              </span>
            ) : null}
          </div>
          {person.self ? null : (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 max-md:justify-start md:max-lg:justify-start">
              {signedIn ? (
                <>
                  <RelationshipActions full person={person} relation={relation} />
                  {person.canMessage ? <MessageButton accountId={person.id} /> : null}
                </>
              ) : (
                <Button type="button" variant="primary" className="max-w-full whitespace-normal!" onClick={requestSignIn}>
                  {t("community.profile.signInToFollow")}
                </Button>
              )}
            </div>
          )}
          {details ? (
            <dl className="m-0 mt-5 grid grid-cols-3 gap-2 rounded-panel bg-surface-2 p-3 text-center">
              {([
                ["followers", details.counts.followers],
                ["following", details.counts.following],
                ["friends", details.counts.friends],
              ] as const).map(([key, value]) => (
                <div key={key} className="flex min-w-0 flex-col-reverse justify-end gap-0.5">
                  <dt className="text-xs leading-snug text-muted">{t(`community.profile.${key}`)}</dt>
                  <dd className="m-0 font-display text-xl font-bold tabular-nums text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {details?.mutual && (details.mutual.friendCount > 0 || details.mutual.groupCount > 0) ? (
            <div className="mt-4 flex flex-col gap-2 text-sm text-muted">
              {details.mutual.friendCount > 0 ? (
                <p className="m-0 flex items-center gap-2">
                  <span aria-hidden="true" className="flex shrink-0 -space-x-2">
                    {details.mutual.friends.map(friend => (
                      <PersonAvatar key={friend.id} name={friend.displayName} url={friend.avatarUrl} size="xs" />
                    ))}
                  </span>
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {mutualSentence(details.mutual.friends.map(friend => friend.displayName), details.mutual.friendCount, "friends", t)}
                  </span>
                </p>
              ) : null}
              {details.mutual.groupCount > 0 ? (
                <p className="m-0 flex items-center gap-2">
                  <Users className="shrink-0 text-base" aria-hidden="true" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {t("community.profile.sharedGroups")}{" "}
                    {details.mutual.groups.map((group, index) => (
                      <span key={group.id}>
                        {index ? ", " : ""}
                        <Link href={`/community/g/${group.id}`} className="font-semibold text-ink hover:underline">{group.name}</Link>
                      </span>
                    ))}
                    {details.mutual.groupCount > details.mutual.groups.length
                      ? ` ${t("community.profile.andMoreGroups", { count: details.mutual.groupCount - details.mutual.groups.length })}`
                      : ""}
                  </span>
                </p>
              ) : null}
            </div>
          ) : null}
        </section>
        {details ? <AwardBadges accountId={person.id} /> : null}
        {details ? <PodiumBadges accountId={person.id} /> : null}
        {details ? <ProfileWebStats accountId={person.id} /> : null}
        {wca.data ? (
          <section aria-labelledby="community-profile-wca" className="mt-4">
            <h2 id="community-profile-wca" className="mb-3 mt-0 px-1 text-base font-semibold tracking-tight text-ink">{t("community.profile.wcaRecords")}</h2>
            <WcaPrTiles compact profile={wca.data} />
          </section>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-col gap-4 lg:col-span-8 lg:gap-6 max-md:gap-3">
        {person.limited ? (
          <EmptyState
            icon={<Lock />}
            title={t("community.profile.privateTitle")}
            description={
              relation.followPending
                ? t("community.profile.pendingDetail", { name: person.displayName })
                : t("community.profile.privateDetail", { name: person.displayName })
            }
          />
        ) : (
          <section aria-labelledby="community-profile-posts" className="flex flex-col gap-3 sm:gap-4">
            <h2 id="community-profile-posts" className="m-0 px-1 font-display text-xl font-bold text-ink">{t("feed.profile.title")}</h2>
            <FeedList source={{ kind: "account", accountId: person.id, self: person.self }} signedIn={signedIn} />
          </section>
        )}
      </div>
    </div>
  );
}
