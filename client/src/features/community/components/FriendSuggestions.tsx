import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { X } from "@/components/ui/Icon";
import { SectionCard } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { provinceName } from "@shared/provinces";
import type { SuggestionReason } from "@shared/suggestions";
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

/** Gợi ý kết bạn trong tab Bạn bè: người cùng thi giải WCA, cùng nhóm hay cùng tỉnh. Không có ai thì ẩn hẳn. */
export function FriendSuggestions({ limit }: { limit?: number } = {}) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const suggestions = useQuery(trpc.social.suggestions.queryOptions(undefined, { staleTime: 60_000 }));
  const dismiss = useMutation(trpc.social.dismissSuggestion.mutationOptions({
    onSuccess: () => queryClient.invalidateQueries(trpc.social.suggestions.pathFilter()),
    onError: error => {
      toast.error(errorMessage(error, t));
    },
  }));
  const people = (suggestions.data ?? []).slice(0, limit);
  if (people.length === 0) return null;

  return (
    <SectionCard title={t("community.section.suggestions")}>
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
    </SectionCard>
  );
}
