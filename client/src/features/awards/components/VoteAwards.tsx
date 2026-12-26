import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Link } from "wouter";
import { CUBE_AWARDS, PEOPLE_AWARDS, type VoteAward } from "@shared/awards";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/FormControls";
import { Check, Trash2 } from "@/components/ui/Icon";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { requestSignIn } from "@/lib/signInRequest";
import { useTRPC } from "@/lib/trpc";
import { nomineeSuggestions, type NomineeSuggestion } from "../lib/wcaAwardFormat";
import { AwardCard } from "./AwardCard";

export type Nominee = { id: number; name: string; note: string; url: string };
export type VoteAwardData = { category: VoteAward; nominees: Nominee[]; mine: number | null };
export type CanVote = "yes" | "signin" | "tooNew" | "unverified" | "notOpen";

const EMPTY = { name: "", note: "", url: "" };

/** Ô thêm đề cử của quản trị viên, mở trong hộp thoại. */
function NomineeDialog({ category, suggestions, pending, onClose, onSave }: {
  category: VoteAward | null;
  suggestions: NomineeSuggestion[];
  pending: boolean;
  onClose: () => void;
  onSave: (nominee: typeof EMPTY) => void;
}) {
  const { t } = useLanguage();
  const [form, setForm] = useState(EMPTY);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (form.name.trim()) onSave(form);
  };
  const field = (key: keyof typeof EMPTY, label: string, maxLength: number) => (
    <Input
      aria-label={label}
      placeholder={label}
      maxLength={maxLength}
      type={key === "url" ? "url" : "text"}
      value={form[key]}
      onChange={event => setForm({ ...form, [key]: event.target.value })}
    />
  );
  return (
    <Dialog open={category !== null} onOpenChange={open => { if (!open) { setForm(EMPTY); onClose(); } }} dialogClassName="sm:max-w-md">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{category ? t(`awards.${category}`) : ""}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-3 px-4 pb-4 sm:px-6 sm:pb-6">
          {suggestions.length ? (
            <div role="group" aria-label={t("awards.admin.suggest")} className="flex flex-col gap-2">
              <span className="text-xs text-muted">{t("awards.admin.suggest")}</span>
              <div className="flex flex-wrap gap-2">
                {suggestions.map(suggestion => (
                  <Button key={suggestion.url} type="button" size="sm" variant={form.url === suggestion.url ? "selected" : "soft"} aria-pressed={form.url === suggestion.url} onClick={() => setForm(suggestion)}>
                    {suggestion.name}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          {field("name", t("awards.admin.name"), 80)}
          {field("note", t("awards.admin.note"), 200)}
          {field("url", t("awards.admin.url"), 300)}
          <Button type="submit" variant="primary" loading={pending} disabled={!form.name.trim()}>{t("awards.admin.save")}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Giải cộng đồng bầu: mỗi hạng mục một phiếu cho một đề cử. Quản trị viên thêm, bỏ đề cử ngay tại đây. */
export function VoteAwards({ awards, canVote, isAdmin }: { awards: VoteAwardData[]; canVote: CanVote; isAdmin: boolean }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState<VoteAward | null>(null);
  // Đổi key để ô nhập trống lại sau mỗi lần lưu.
  const [formKey, setFormKey] = useState(0);
  const [removing, setRemoving] = useState<Nominee | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: trpc.awards.current.queryKey() });
  const onError = (error: unknown) => toast.error(errorMessage(error, t));
  const vote = useMutation(trpc.awards.vote.mutationOptions({
    onSuccess: async () => {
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
  const add = useMutation(trpc.awards.addNominee.mutationOptions({
    onSuccess: async () => {
      setAdding(null);
      setFormKey(key => key + 1);
      await refresh();
    },
    onError,
  }));
  const remove = useMutation(trpc.awards.removeNominee.mutationOptions({
    onSuccess: async () => {
      setRemoving(null);
      await refresh();
    },
    onError,
  }));
  const busy = vote.isPending || unvote.isPending;
  // Số liệu WCA chỉ để gợi ý đề cử nên chỉ tải cho quản trị viên.
  const wca = useQuery(trpc.awards.wca.queryOptions({}, { enabled: isAdmin, staleTime: 5 * 60_000 }));

  const card = ({ category, nominees, mine }: VoteAwardData) => (
    <AwardCard key={category} category={category}>
      {nominees.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t("awards.vote.noNominee")}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {nominees.map(nominee => {
            const chosen = mine === nominee.id;
            return (
              <li key={nominee.id} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="m-0 break-words text-sm font-semibold text-ink">{nominee.name}</p>
                  {nominee.note || nominee.url ? (
                    <p className="m-0 break-words text-xs text-muted">
                      {nominee.note}
                      {nominee.url ? (
                        <a href={nominee.url} target="_blank" rel="noreferrer" className="ml-1 font-semibold text-primary hover:underline">
                          {t("awards.vote.link")}
                        </a>
                      ) : null}
                    </p>
                  ) : null}
                </div>
                {canVote === "notOpen" ? null : (
                  <Button
                    type="button"
                    size="sm"
                    variant={chosen ? "selected" : "soft"}
                    aria-pressed={chosen}
                    disabled={busy || canVote === "tooNew" || canVote === "unverified"}
                    icon={chosen ? <Check aria-hidden="true" /> : undefined}
                    onClick={() => {
                      if (canVote === "signin") requestSignIn();
                      else if (chosen) unvote.mutate({ category });
                      else vote.mutate({ category, nomineeId: nominee.id });
                    }}
                  >
                    {t(chosen ? "awards.vote.picked" : "awards.vote.pick")}
                  </Button>
                )}
                {isAdmin ? (
                  <Button type="button" variant="ghost" size="sm" aria-label={t("awards.admin.remove", { name: nominee.name })} onClick={() => setRemoving(nominee)}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {isAdmin ? (
        <Button type="button" variant="outline" size="sm" onClick={() => setAdding(category)}>{t("awards.admin.add")}</Button>
      ) : null}
    </AwardCard>
  );

  const group = (id: "people" | "cubes", categories: readonly VoteAward[]) => (
    <section aria-labelledby={`awards-group-${id}`} className="flex flex-col gap-3">
      <h2 id={`awards-group-${id}`} className="m-0 px-1 font-display text-xl font-bold text-ink">{t(`awards.group.${id}`)}</h2>
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4 lg:items-start">
        {awards.filter(award => categories.includes(award.category)).map(card)}
      </div>
    </section>
  );

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <p className="m-0 text-center text-sm text-muted">
        {t(
          canVote === "notOpen"
            ? "awards.vote.notOpen"
            : canVote === "tooNew"
              ? "awards.vote.tooNew"
              : canVote === "unverified"
                ? "awards.vote.unverified"
                : "awards.vote.note"
        )}
      </p>
      {canVote === "signin" ? (
        <Button type="button" variant="primary" className="self-center" onClick={requestSignIn}>{t("awards.vote.signIn")}</Button>
      ) : null}
      {canVote === "unverified" ? (
        <div className="flex flex-wrap justify-center gap-4 text-sm font-semibold">
          <Link href="/settings?group=account" className="text-primary hover:underline">{t("awards.vote.link.account")}</Link>
          <Link href="/daily" className="text-primary hover:underline">{t("awards.vote.link.daily")}</Link>
        </div>
      ) : null}
      {group("people", PEOPLE_AWARDS)}
      {group("cubes", CUBE_AWARDS)}
      <NomineeDialog
        key={formKey}
        category={adding}
        suggestions={adding ? nomineeSuggestions(adding, wca.data?.data, t) : []}
        pending={add.isPending}
        onClose={() => setAdding(null)}
        onSave={nominee => adding && add.mutate({ category: adding, ...nominee })}
      />
      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={removing ? t("awards.admin.remove", { name: removing.name }) : ""}
        description={t("awards.admin.removeDetail")}
        tone="danger"
        pending={remove.isPending}
        confirmLabel={removing ? t("awards.admin.remove", { name: removing.name }) : ""}
        onConfirm={() => removing && remove.mutate({ nomineeId: removing.id })}
      />
    </div>
  );
}
