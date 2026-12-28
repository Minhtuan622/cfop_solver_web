import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";
import { Button, buttonClass } from "@/components/ui/Button";
import { X } from "@/components/ui/Icon";
import { OfflineNotice, SectionCard, StatusFeedback } from "@/components/ui/StudioUI";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { provinceName } from "@shared/provinces";
import type { SuggestionReason } from "@shared/suggestions";
import type { SocialPerson, SocialRelation } from "../lib/useSocialActions";
import { PersonRow } from "./PersonRow";
import { RelationshipActions } from "./RelationshipActions";

type Translate = ReturnType<typeof useLanguage>["t"];

function reasonText(reason: SuggestionReason, t: Translate) {
  if (reason.kind === "competition")
    return reason.count > 1
      ? t("community.suggestion.competitionMore", { name: reason.name, count: reason.count - 1 })
      : t("community.suggestion.competition", { name: reason.name });
  if (reason.kind === "group")
    return reason.count > 1
      ? t("community.suggestion.groupMore", { name: reason.name, count: reason.count - 1 })
      : t("community.suggestion.group", { name: reason.name });
  return t("community.suggestion.province", { province: provinceName(reason.province) ?? reason.province });
}

/** Dòng phụ dưới tên: số bạn chung (nếu có) đứng trước vì ngắn, rồi lý do mạnh nhất; trên điện thoại phần cuối có thể bị cắt. */
export function suggestionDetail(person: { reasons: SuggestionReason[]; mutualFriends: number }, t: Translate) {
  const parts = person.mutualFriends > 0 ? [t("community.mutual", { count: person.mutualFriends })] : [];
  parts.push(...person.reasons.slice(0, 1).map(reason => reasonText(reason, t)));
  return parts.join(" · ");
}

type SuggestedPerson = SocialPerson & { relation: SocialRelation; reasons: SuggestionReason[]; mutualFriends: number };

function SuggestionRows({ people }: { people: readonly SuggestedPerson[] }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const dismiss = useMutation(trpc.social.dismissSuggestion.mutationOptions({
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries(trpc.social.suggestions.pathFilter()),
      queryClient.invalidateQueries(trpc.social.provinceSuggestions.pathFilter()),
    ]),
    onError: error => {
      toast.error(errorMessage(error, t));
    },
  }));
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {people.map(person => (
        <PersonRow
          key={person.id}
          person={person}
          detail={suggestionDetail(person, t)}
          actions={
            <>
              <RelationshipActions person={person} relation={person.relation} />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={t("community.suggestion.dismissLabel", { name: person.displayName })}
                title={t("community.suggestion.dismiss")}
                disabled={dismiss.isPending && dismiss.variables?.accountId === person.id}
                onClick={() => dismiss.mutate({ accountId: person.id })}
              >
                <X className="text-sm" />
              </Button>
            </>
          }
        />
      ))}
    </ul>
  );
}

/** Only mount this local discovery query on explicit selection, not on the feed.
 * Do not retain a cached location-based list after the filter is closed. */
function ProvinceSuggestions({ accountId }: { accountId: number }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const query = useQuery(trpc.social.provinceSuggestions.queryOptions(undefined, {
    staleTime: 0, gcTime: 0, refetchOnMount: "always", refetchOnWindowFocus: "always", refetchOnReconnect: "always",
  }));
  return (
    <div>
      <p className="mb-3 mt-0 text-sm text-muted">{t("community.suggestion.provinceHelp")}</p>
      {/* A paused freshness check cannot confirm current province consent. */}
      {query.isPaused ? (
        <OfflineNotice />
      ) : query.isError ? (
        <StatusFeedback tone="danger" onRetry={() => void query.refetch()}>{errorMessage(query.error, t)}</StatusFeedback>
      ) : query.isFetching || !query.data ? (
        <p role="status" className="m-0 text-sm text-muted">{t("community.loading")}</p>
      ) : query.data.viewerId !== accountId ? (
        // The global account-change handler resets queries. This guard also
        // refuses a late/cached response belonging to a different viewer.
        <StatusFeedback tone="secondary" onRetry={() => void query.refetch()}>{t("community.suggestion.refresh")}</StatusFeedback>
      ) : query.data.status === "unavailable" ? (
        <div className="flex flex-col items-start gap-3 rounded-panel bg-surface-2 p-3">
          <p className="m-0 text-sm text-muted">{t("community.suggestion.provinceOptIn")}</p>
          <Link href="/settings?group=privacy" className={cn(buttonClass("soft", "sm"), "min-h-11 max-w-full !whitespace-normal text-center")}>
            {t("community.suggestion.privacyLink")}
          </Link>
        </div>
      ) : query.data.people.length === 0 ? (
        <p role="status" className="m-0 text-sm text-muted">{t("community.suggestion.provinceEmpty")}</p>
      ) : <SuggestionRows people={query.data.people} />}
    </div>
  );
}

/** General suggestions keep their current behavior in the feed. The Friends
 * page offers an explicit same-province filter even when general results are empty. */
export function FriendSuggestions({ limit, discoveryAccountId }: { limit?: number; discoveryAccountId?: number } = {}) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [scope, setScope] = useState<"all" | "province">("all");
  const discoverByProvince = discoveryAccountId !== undefined;
  const nearby = discoveryAccountId !== undefined && scope === "province";
  const suggestions = useQuery(trpc.social.suggestions.queryOptions(undefined, { staleTime: 60_000, enabled: !nearby }));
  const people = (suggestions.data ?? []).slice(0, limit);
  if (!discoverByProvince && people.length === 0) return null;

  return (
    <SectionCard title={t("community.section.suggestions")}>
      {discoverByProvince ? (
        <div role="group" aria-label={t("community.suggestion.filter")} className="mb-4 flex flex-wrap gap-2">
          <Button
            type="button"
            variant={nearby ? "soft" : "selected"}
            size="sm"
            className="min-h-11 max-w-full !whitespace-normal"
            aria-pressed={!nearby}
            onClick={() => setScope("all")}
          >
            {t("community.suggestion.all")}
          </Button>
          <Button
            type="button"
            variant={nearby ? "selected" : "soft"}
            size="sm"
            className="min-h-11 max-w-full !whitespace-normal"
            aria-pressed={nearby}
            onClick={() => setScope("province")}
          >
            {t("community.suggestion.sameProvince")}
          </Button>
        </div>
      ) : null}
      {nearby ? <ProvinceSuggestions key={discoveryAccountId} accountId={discoveryAccountId} /> : suggestions.isError && discoverByProvince ? (
        <StatusFeedback tone="danger" onRetry={() => void suggestions.refetch()}>{errorMessage(suggestions.error, t)}</StatusFeedback>
      ) : people.length ? <SuggestionRows people={people} /> : (
        <p role="status" className="m-0 text-sm text-muted">
          {t(suggestions.isPending ? "community.loading" : "community.suggestion.empty")}
        </p>
      )}
    </SectionCard>
  );
}
