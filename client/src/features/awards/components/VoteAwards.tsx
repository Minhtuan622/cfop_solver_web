import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { VoteAward } from "@shared/awards";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Check, Search } from "@/components/ui/Icon";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { requestSignIn } from "@/lib/signInRequest";
import { useTRPC } from "@/lib/trpc";
import { AwardCard } from "./AwardCard";
import { AwardPerson, type AwardPersonData } from "./AwardPerson";

export type VoteAwardData = { category: VoteAward; nominees: AwardPersonData[]; mine: AwardPersonData | null };
export type CanVote = "yes" | "signin" | "tooNew";

/** Ô tìm người để đề cử, mở trong hộp thoại cho trang khỏi chật. */
function NominateDialog({ category, onClose, onPick }: { category: VoteAward | null; onClose: () => void; onPick: (accountId: number) => void }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);
  useEffect(() => {
    if (!category) {
      setQuery("");
      setTerm("");
    }
  }, [category]);
  const search = useQuery(trpc.social.search.queryOptions({ query: term }, { enabled: Boolean(category) && term.length >= 2, staleTime: 15_000 }));

  return (
    <Dialog open={category !== null} onOpenChange={open => { if (!open) onClose(); }} dialogClassName="sm:max-w-md">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{category ? t(`awards.${category}`) : ""}</DialogTitle>
        </DialogHeader>
        <div className="flex min-h-[18rem] flex-col gap-3 overflow-y-auto px-4 pb-4 sm:px-6 sm:pb-6">
          <Input
            type="search"
            autoComplete="off"
            aria-label={t("awards.vote.search")}
            placeholder={t("awards.vote.search")}
            icon={<Search className="text-sm" />}
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
          {term.length < 2 ? null : search.isPending ? (
            <p className="m-0 text-sm text-muted">{t("community.loading")}</p>
          ) : search.isError ? (
            <p className="m-0 text-sm text-danger">{errorMessage(search.error, t)}</p>
          ) : search.data.length === 0 ? (
            <p className="m-0 text-sm text-muted">{t("community.search.empty")}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {search.data.map(person => (
                <AwardPerson
                  key={person.id}
                  person={{ accountId: person.id, displayName: person.displayName, avatarUrl: person.avatarUrl }}
                  detail={person.wcaId}
                  action={<Button type="button" variant="primary" size="sm" onClick={() => onPick(person.id)}>{t("awards.vote.pick")}</Button>}
                />
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Giải cộng đồng bình chọn: mỗi hạng mục một phiếu, bầu người đã được đề cử hoặc đề cử người mới. */
export function VoteAwards({ awards, canVote }: { awards: VoteAwardData[]; canVote: CanVote }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [nominating, setNominating] = useState<VoteAward | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: trpc.awards.current.queryKey() });
  const onError = (error: unknown) => toast.error(errorMessage(error, t));
  const vote = useMutation(trpc.awards.vote.mutationOptions({
    onSuccess: async () => {
      setNominating(null);
      toast.success(t("awards.vote.done"));
      await refresh();
    },
    onError,
  }));
  const unvote = useMutation(trpc.awards.unvote.mutationOptions({
    onSuccess: async () => {
      toast.success(t("awards.vote.removed"));
      await refresh();
    },
    onError,
  }));
  const busy = vote.isPending || unvote.isPending;

  const cast = (category: VoteAward, nomineeId: number) => {
    if (canVote === "signin") return requestSignIn();
    vote.mutate({ category, nomineeId });
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-center text-sm text-muted">{canVote === "tooNew" ? t("awards.vote.tooNew") : t("awards.vote.note")}</p>
      {canVote === "signin" ? (
        <Button type="button" variant="primary" className="self-center" onClick={requestSignIn}>{t("awards.vote.signIn")}</Button>
      ) : null}
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-3 lg:items-start">
        {awards.map(({ category, nominees, mine }) => {
          // Người mình bầu có thể nằm ngoài danh sách rút gọn: đưa lên đầu để luôn thấy.
          const list = mine && !nominees.some(person => person.accountId === mine.accountId) ? [mine, ...nominees] : nominees;
          return (
            <AwardCard key={category} category={category}>
              {list.length === 0 ? (
                <p className="m-0 text-sm text-muted">{t("awards.vote.noNominee")}</p>
              ) : (
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                  {list.map(person => {
                    const chosen = mine?.accountId === person.accountId;
                    return (
                      <AwardPerson
                        key={person.accountId}
                        person={person}
                        action={
                          <Button
                            type="button"
                            size="sm"
                            variant={chosen ? "selected" : "soft"}
                            aria-pressed={chosen}
                            disabled={busy || canVote === "tooNew"}
                            icon={chosen ? <Check aria-hidden="true" /> : undefined}
                            onClick={() => (chosen ? unvote.mutate({ category }) : cast(category, person.accountId))}
                          >
                            {t(chosen ? "awards.vote.picked" : "awards.vote.pick")}
                          </Button>
                        }
                      />
                    );
                  })}
                </ul>
              )}
              {canVote === "yes" ? (
                <Button type="button" variant="outline" size="sm" onClick={() => setNominating(category)}>{t("awards.vote.other")}</Button>
              ) : null}
            </AwardCard>
          );
        })}
      </div>
      <NominateDialog category={nominating} onClose={() => setNominating(null)} onPick={id => nominating && cast(nominating, id)} />
    </div>
  );
}
