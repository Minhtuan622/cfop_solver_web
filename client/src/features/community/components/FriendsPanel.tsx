import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Search } from "@/components/ui/Icon";
import { EmptyState, PendingButton, SectionCard, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage, mustHide } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { useSocialActions, type SocialPerson, type SocialRelation } from "../lib/useSocialActions";
import { FriendSuggestions } from "./FriendSuggestions";
import { MessageButton } from "./Chat";
import { PersonRow } from "./PersonRow";
import { RelationshipActions } from "./RelationshipActions";

type RelatedPerson = SocialPerson & { relation: SocialRelation };

function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function FollowRequestActions({ accountId }: { accountId: number }) {
  const { t } = useLanguage();
  const actions = useSocialActions();
  return (
    <>
      <PendingButton
        type="button"
        variant="primary"
        size="sm"
        pending={actions.respondFollowRequest.isPending}
        onClick={() => actions.respondFollowRequest.mutate({ accountId, accept: true })}
      >
        {t("community.action.accept")}
      </PendingButton>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={actions.respondFollowRequest.isPending}
        onClick={() => actions.respondFollowRequest.mutate({ accountId, accept: false })}
      >
        {t("community.action.decline")}
      </Button>
    </>
  );
}

function PeopleList({ people, detail, actions }: {
  people: RelatedPerson[];
  detail?: (person: RelatedPerson) => ReactNode;
  actions?: (person: RelatedPerson) => ReactNode;
}) {
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {people.map(person => (
        <PersonRow
          key={person.id}
          person={person}
          detail={detail?.(person)}
          actions={actions ? actions(person) : <RelationshipActions person={person} relation={person.relation} />}
        />
      ))}
    </ul>
  );
}

function ListSection({ title, people, empty, children }: {
  title: string;
  people: RelatedPerson[];
  empty?: string;
  children?: ReactNode;
}) {
  if (people.length === 0 && !empty) return null;
  return (
    <SectionCard title={`${title} (${people.length})`}>
      {people.length === 0 ? <p className="m-0 text-sm text-muted">{empty}</p> : children}
    </SectionCard>
  );
}

/** Tab Bạn bè: ô tìm người, các lời mời đang chờ, gợi ý kết bạn, bảng xếp hạng (nếu có) và ba danh sách bạn bè, đang theo dõi, người theo dõi. */
export function FriendsPanel({ leaderboard, accountId = null }: { leaderboard?: ReactNode; accountId?: number | null } = {}) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [query, setQuery] = useState("");
  const term = useDebounced(query.trim(), 300);
  const searching = term.length >= 2;
  const overview = useQuery(trpc.social.overview.queryOptions(undefined, { staleTime: 15_000 }));
  const search = useQuery(trpc.social.search.queryOptions({ query: term }, { enabled: searching, staleTime: 15_000 }));
  const data = overview.data;

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <div>
        <label htmlFor="community-search" className="sr-only">{t("community.search.label")}</label>
        <Input
          id="community-search"
          type="search"
          autoComplete="off"
          icon={<Search className="text-sm" />}
          placeholder={t("community.search.placeholder")}
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
        {query.trim().length === 1 ? <p className="mt-1.5 px-1 text-xs text-muted">{t("community.search.hint")}</p> : null}
      </div>

      {searching ? (
        <SectionCard title={t("community.search.results")}>
          {search.isError ? (
            <StatusFeedback tone="danger" onRetry={() => void search.refetch()}>{errorMessage(search.error, t)}</StatusFeedback>
          ) : search.isPending ? (
            <p className="m-0 text-sm text-muted">{t("community.loading")}</p>
          ) : search.data.length === 0 ? (
            <p className="m-0 text-sm text-muted">{t("community.search.empty")}</p>
          ) : (
            <PeopleList people={search.data.map(person => ({ ...person, relation: person.relation! }))} />
          )}
        </SectionCard>
      ) : null}

      {mustHide(overview) ? (
        <StatusFeedback tone="danger" onRetry={() => void overview.refetch()}>{errorMessage(overview.error, t)}</StatusFeedback>
      ) : !data ? (
        <EmptyState flat title={t("community.loading")} />
      ) : (
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-2 lg:items-start">
          <div className="flex min-w-0 flex-col gap-4 sm:gap-6">
            <ListSection title={t("community.section.incoming")} people={data.incomingFriendRequests}>
              <PeopleList
                people={data.incomingFriendRequests}
                detail={person => {
                  const mutual = data.incomingFriendRequests.find(row => row.id === person.id)?.mutualFriends ?? 0;
                  return mutual > 0 ? t("community.mutual", { count: mutual }) : person.wcaId;
                }}
              />
            </ListSection>
            <ListSection title={t("community.section.followRequests")} people={data.followRequests}>
              <PeopleList people={data.followRequests} actions={person => <FollowRequestActions accountId={person.id} />} />
            </ListSection>
            <FriendSuggestions discoveryAccountId={accountId ?? undefined} />
            <ListSection title={t("community.section.friends")} people={data.friends} empty={t("community.empty.friends")}>
              {/* Nhắn tin ngay trên dòng bạn bè, khỏi phải mở trang cá nhân. */}
              <PeopleList
                people={data.friends}
                actions={person => (
                  <>
                    <MessageButton accountId={person.id} name={person.displayName} compact />
                    <RelationshipActions person={person} relation={person.relation} />
                  </>
                )}
              />
            </ListSection>
          </div>
          <div className="flex min-w-0 flex-col gap-4 sm:gap-6">
            {leaderboard}
            <ListSection title={t("community.section.outgoing")} people={data.outgoingFriendRequests}>
              <PeopleList people={data.outgoingFriendRequests} />
            </ListSection>
            <ListSection title={t("community.section.following")} people={data.following} empty={t("community.empty.following")}>
              <PeopleList people={data.following} />
            </ListSection>
            <ListSection title={t("community.section.followers")} people={data.followers} empty={t("community.empty.followers")}>
              <PeopleList people={data.followers} />
            </ListSection>
          </div>
        </div>
      )}
    </div>
  );
}
