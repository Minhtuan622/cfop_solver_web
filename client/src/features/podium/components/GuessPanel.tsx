import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PODIUM_SIZE, type PodiumPerson } from "@shared/podium";
import { Button } from "@/components/ui/Button";
import { X } from "@/components/ui/Icon";
import { RankMark } from "@/components/ui/RankMark";
import { Select } from "@/components/ui/Select";
import { EmptyState, SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { formatDateTime, localeOf } from "@/lib/locale";
import { wcaEventShortName } from "@/lib/wcaEvents";
import { requestSignIn } from "@/lib/signInRequest";
import { useTRPC } from "@/lib/trpc";
import { EventPicker } from "./EventPicker";
import { PickList } from "./PickList";

const card = "flex flex-col gap-4 rounded-card bg-surface p-4 sm:p-6";

/** Ba ô podium và danh sách đăng ký của một nội dung. */
function EventGuess({ competitionId, competitionName, eventId, saved, guessed, signedIn }: {
  competitionId: string;
  competitionName: string;
  eventId: string;
  saved: PodiumPerson[] | null;
  guessed: number;
  signedIn: boolean;
}) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  // Chọn hoặc bỏ bằng bàn phím làm nút vừa bấm biến mất: đưa focus sang bước kế tiếp.
  const searchRef = useRef<HTMLInputElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const focusNext = useRef(false);
  // null là chưa chạm vào: hiện dự đoán đã lưu (tải xong sau cũng tự hiện).
  const [draft, setDraft] = useState<PodiumPerson[] | null>(null);
  const picks = draft ?? saved ?? [];
  useEffect(() => {
    if (!focusNext.current) return;
    focusNext.current = false;
    (searchRef.current ?? saveRef.current)?.focus();
  }, [picks.length]);
  const sheet = useQuery(trpc.wca.psychSheet.queryOptions({ id: competitionId, eventId }, { staleTime: 10 * 60_000, retry: false }));
  const save = useMutation(trpc.podium.save.mutationOptions({
    onSuccess: async () => {
      toast.success(t("podium.saved"));
      await queryClient.invalidateQueries({ queryKey: trpc.podium.competition.queryKey({ id: competitionId }) });
      setDraft(null);
    },
    onError: error => {
      toast.error(errorMessage(error, t));
      // Giải vừa hết hạn đoán: hỏi lại để trang hiện đúng là đã khóa, dự đoán đang chọn vẫn giữ.
      void queryClient.invalidateQueries({ queryKey: trpc.podium.competition.queryKey({ id: competitionId }) });
    },
  }));
  if (sheet.isLoading) return <SkeletonList rows={4} label={t("community.loading")} />;
  if (!sheet.data) return <StatusFeedback tone="danger" onRetry={() => void sheet.refetch()}>{errorMessage(sheet.error, t)}</StatusFeedback>;
  if (sheet.data.rows.length < PODIUM_SIZE) return <EmptyState compact title={t("podium.tooFew")} />;
  const full = picks.length === PODIUM_SIZE;
  return (
    <div className={card}>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {Array.from({ length: PODIUM_SIZE }, (_, index) => {
          const person = picks[index];
          return (
            <li key={index} className="flex min-h-12 items-center gap-3 rounded-panel bg-surface-2 px-3 py-2">
              <RankMark rank={index + 1} />
              <span className="sr-only">{t("podium.slot", { place: index + 1 })}</span>
              {person ? (
                <>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{person.name}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={t("podium.remove", { name: person.name, place: index + 1 })}
                    onClick={event => {
                      focusNext.current = event.detail === 0;
                      setDraft(picks.filter((_, other) => other !== index));
                    }}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </>
              ) : (
                <span className="min-w-0 flex-1 text-sm text-muted">{index === picks.length ? t("podium.slotEmpty") : ""}</span>
              )}
            </li>
          );
        })}
      </ol>
      {full ? null : (
        <PickList
          eventId={eventId}
          sortBy={sheet.data.sortBy}
          competitors={sheet.data.rows}
          chosen={picks}
          searchRef={searchRef}
          onPick={(person, keyboard) => {
            focusNext.current = keyboard;
            setDraft([...picks, person]);
          }}
        />
      )}
      {full ? (
        <p className="m-0 text-center text-sm text-ink">
          {t("podium.confirm", { competition: competitionName, event: wcaEventShortName(eventId, language) })}
        </p>
      ) : null}
      {full ? (
        <Button
          ref={saveRef}
          variant="primary"
          loading={save.isPending}
          disabled={signedIn && draft === null}
          onClick={() => (signedIn ? save.mutate({ id: competitionId, eventId, picks }) : requestSignIn())}
        >
          {signedIn ? t("podium.save") : t("podium.signIn")}
        </Button>
      ) : null}
      <p className="m-0 text-center text-xs text-muted">{t("podium.guessed", { count: guessed })}</p>
    </div>
  );
}

/** Tab Đoán: chọn giải sắp tới, chọn nội dung, chọn top 3. */
export function GuessPanel() {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const [picked, setPicked] = useState("");
  const [pickedEvent, setPickedEvent] = useState("");
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const list = useQuery(trpc.podium.competitions.queryOptions(undefined, { staleTime: 5 * 60_000, retry: false }));
  const upcoming = list.data?.upcoming ?? [];
  const competitionId = upcoming.some(item => item.id === picked) ? picked : (upcoming[0]?.id ?? "");
  const detail = useQuery(trpc.podium.competition.queryOptions({ id: competitionId }, { enabled: Boolean(competitionId), staleTime: 30_000, retry: false }));
  if (list.isLoading) return <SkeletonList rows={4} label={t("community.loading")} />;
  if (list.isError) return <StatusFeedback tone="danger" onRetry={() => void list.refetch()}>{errorMessage(list.error, t)}</StatusFeedback>;
  if (!competitionId) return <EmptyState compact title={t("podium.noUpcoming")} />;
  const data = detail.data;
  const eventId = data?.eventIds.includes(pickedEvent) ? pickedEvent : (data?.eventIds[0] ?? "");
  const mine = data?.mine.find(row => row.eventId === eventId);
  const lockTime = data
    ? formatDateTime(data.lockAt, localeOf(language), { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })
    : "";
  return (
    <div className="flex flex-col gap-3">
      <Select value={competitionId} onChange={event => setPicked(event.target.value)} aria-label={t("podium.competition")} className="w-full">
        {upcoming.map(item => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </Select>
      {detail.isLoading ? <SkeletonList rows={4} label={t("community.loading")} /> : null}
      {detail.isError ? <StatusFeedback tone="danger" onRetry={() => void detail.refetch()}>{errorMessage(detail.error, t)}</StatusFeedback> : null}
      {data ? (
        <>
          <p className="m-0 text-center text-sm text-muted">{data.locked ? t("podium.closed") : t("podium.lockAt", { time: lockTime })}</p>
          {data.locked ? null : (
            <>
              <EventPicker eventIds={data.eventIds} value={eventId} marked={new Set(data.mine.map(row => row.eventId))} onChange={setPickedEvent} />
              {eventId ? (
                <EventGuess
                  key={`${competitionId}-${eventId}`}
                  competitionId={competitionId}
                  competitionName={upcoming.find(item => item.id === competitionId)?.name ?? ""}
                  eventId={eventId}
                  saved={mine?.picks ?? null}
                  guessed={data.counts[eventId] ?? 0}
                  signedIn={Boolean(account.data)}
                />
              ) : null}
              <p className="m-0 text-center text-xs text-muted">{t("podium.rules")}</p>
            </>
          )}
        </>
      ) : null}
    </div>
  );
}
