import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { wcaEventName } from "@/lib/wcaEvents";
import { cn } from "@/lib/utils";
import { EXPORT_EVENT_IDS } from "../../../../../shared/wcaExport";
import { flagEmoji } from "../lib/wcaCalendar";
import { formatWcaRecordValue } from "../lib/wcaRecords";
import { wrEntriesFor, type WrKind } from "../lib/wrReconstructions";
import { Attempt, CopyBlock } from "./WrReconstructionDialog";

type EventId = (typeof EXPORT_EVENT_IDS)[number];

/** A result on screen: a row of a ranking (holder known) or a record value of a region (holder looked up). */
export type RecordTarget = {
  eventId: string;
  kind: WrKind;
  value: number;
  /** "world", a continent id ("_Asia") or an ISO2 country code: where to look for the holder when it is not given. */
  scope: string;
  person?: { id: string; name: string; countryIso2?: string };
};

/** Holder(s) of a region's record, from the stored WR history (world) or the region's ranking (rank 1 with that value). */
function useHolders(target: RecordTarget) {
  const trpc = useTRPC();
  const known = Boolean(target.person);
  const eventId = target.eventId as EventId;
  const isExportEvent = (EXPORT_EVENT_IDS as readonly string[]).includes(target.eventId);
  const world = target.scope === "world";
  const wr = useQuery(
    trpc.wca.exportWrHistory.queryOptions({ eventId, type: target.kind }, { enabled: !known && world && isExportEvent, staleTime: 60 * 60 * 1000, retry: false })
  );
  const ranking = useQuery(
    trpc.wca.exportRanking.queryOptions(
      { scope: target.scope as "world", eventId, type: target.kind },
      { enabled: !known && !world && isExportEvent, staleTime: 60 * 60 * 1000, retry: false }
    )
  );
  if (target.person) return { holders: [target.person], isLoading: false };
  if (world) {
    const last = wr.data?.steps.at(-1);
    return { holders: last && last.value === target.value ? [{ id: last.personId, name: last.name }] : [], isLoading: wr.isLoading };
  }
  const entries = ranking.data?.entries.filter(entry => entry.best === target.value) ?? [];
  return { holders: entries.map(entry => ({ id: entry.personId, name: entry.name, countryIso2: entry.countryIso2 })), isLoading: ranking.isLoading };
}

function Detail({ target, holder }: { target: RecordTarget; holder: { id: string; name: string; countryIso2?: string } }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const detail = useQuery(
    trpc.wca.recordDetail.queryOptions(
      { personId: holder.id, eventId: target.eventId as EventId, kind: target.kind, value: target.value },
      { staleTime: 30 * 60 * 1000, retry: false }
    )
  );
  const reconstruction = wrEntriesFor(target.eventId, target.kind, target.value).find(entry => entry.holder.wcaId === holder.id);
  if (detail.isLoading) return <SkeletonList rows={4} label={t("wcax.loading")} />;
  const data = detail.data;
  return (
    <div className="flex flex-col gap-5">
      <section className="grid gap-3 rounded-panel bg-surface-2 p-4 sm:grid-cols-2" aria-label={t("wcax.detail.holder")}>
        <div className="min-w-0">
          <p className="m-0 text-xs font-semibold text-muted">{t("wcax.detail.holder")}</p>
          <p className="m-0 mt-1 [overflow-wrap:anywhere] text-base font-semibold">
            {holder.countryIso2 ? <span className="mr-1.5" aria-hidden="true">{flagEmoji(holder.countryIso2)}</span> : null}
            <Link href={`/wca/persons/${holder.id}`} className="text-ink hover:text-primary hover:underline">
              {holder.name}
            </Link>
          </p>
          <p className="m-0 text-xs text-muted">{holder.id}</p>
        </div>
        {data ? (
          <div className="min-w-0">
            <p className="m-0 text-xs font-semibold text-muted">{t("wcax.detail.competition")}</p>
            <p className="m-0 mt-1 [overflow-wrap:anywhere] text-base font-semibold">
              <Link href={`/wca/competitions/${data.competition.id}`} className="text-ink hover:text-primary hover:underline">
                {data.competition.name}
              </Link>
            </p>
            <p className="m-0 text-xs text-muted">
              {flagEmoji(data.competition.countryIso2)} {data.competition.city} · {data.competition.startDate} · {t(`wca.mine.round.${data.roundTypeId}`)}
              {data.recordTag ? <span className="ml-1.5 rounded-full bg-primary-soft px-2 py-0.5 font-semibold text-primary">{data.recordTag}</span> : null}
            </p>
          </div>
        ) : null}
      </section>

      {detail.isError ? (
        <StatusFeedback tone="danger" title={t("wcax.detail.failed")} onRetry={() => void detail.refetch()}>
          {errorMessage(detail.error, t)}
        </StatusFeedback>
      ) : null}

      {reconstruction ? (
        <section className="flex flex-col gap-3" aria-label={t("records.wr.solution")}>
          <ul className="m-0 flex list-none flex-col gap-5 p-0">
            {reconstruction.attempts.map(attempt => (
              <Attempt key={attempt.n} eventId={target.eventId} kind={target.kind} attempt={attempt} />
            ))}
          </ul>
          <p className="m-0 text-xs leading-relaxed text-muted">{t("records.wr.sources")} reco.nz</p>
        </section>
      ) : data ? (
        <section className="flex flex-col gap-3" aria-label={t("wcax.detail.attempts")}>
          <h3 className="m-0 text-sm font-semibold tracking-tight text-ink">{t("wcax.detail.attempts")}</h3>
          <ol className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {data.attempts.map(attempt => (
              <li
                key={attempt.n}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-sm tabular-nums",
                  attempt.counts ? "bg-primary-soft font-semibold text-primary" : "bg-surface-2 text-ink"
                )}
              >
                {attempt.value < 0 ? (attempt.value === -2 ? "DNS" : "DNF") : formatWcaRecordValue(target.eventId, "single", attempt.value)}
              </li>
            ))}
          </ol>
          {data.scrambleStatus === "exact"
            ? data.attempts
                .filter(attempt => attempt.scramble)
                .map(attempt => (
                  <CopyBlock
                    key={attempt.n}
                    label={`${t("records.wr.scramble")} · ${t("records.wr.attempt", { n: attempt.n })} · ${t("records.wr.fromWca")}`}
                    text={attempt.scramble ?? ""}
                  />
                ))
            : null}
          {data.scrambleStatus === "groups" ? (
            <p className="m-0 text-sm text-muted">
              {t("wcax.detail.groups", { count: data.groups.length })}{" "}
              <Link href={`/wca/competitions/${data.competition.id}`} className="font-semibold text-primary hover:underline">
                {t("wcax.detail.allScrambles")}
              </Link>
            </p>
          ) : null}
          {data.scrambleStatus === "none" ? <p className="m-0 text-sm text-muted">{t("wcax.detail.noScramble")}</p> : null}
          <p className="m-0 text-xs text-muted">{t("records.wr.noSolution")}</p>
        </section>
      ) : null}
    </div>
  );
}

/** Who set a record or ranking result, where, the attempts of that round, its scramble and a reconstructed solution when one is known. */
export function RecordDetailDialog({ target, onClose }: { target: RecordTarget | null; onClose: () => void }) {
  const { t } = useLanguage();
  return (
    <Dialog open={Boolean(target)} onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent>
        {target ? <DialogBody target={target} onClose={onClose} /> : null}
        <DialogFooter>
          <button type="button" className={buttonClass("secondary", "md")} onClick={onClose}>
            {t("common.close")}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DialogBody({ target, onClose }: { target: RecordTarget; onClose: () => void }) {
  const { language, t } = useLanguage();
  const { holders, isLoading } = useHolders(target);
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {wcaEventName(target.eventId, language)} · {t(`wca.records.${target.kind}`)} ·{" "}
          <span className="tabular-nums">{formatWcaRecordValue(target.eventId, target.kind, target.value)}</span>
        </DialogTitle>
        <DialogDescription>{t("wcax.detail.description")}</DialogDescription>
      </DialogHeader>
      <div
        className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 pb-4"
        // Đã sang trang khác thì đóng hộp luôn: mạng chậm mà bấm Quay lại sớm, hộp cũ không còn nằm che danh sách.
        onClick={event => {
          if (event.defaultPrevented && (event.target as Element).closest?.("a")) onClose();
        }}
      >
        {isLoading ? <SkeletonList rows={3} label={t("wcax.loading")} /> : null}
        {!isLoading && holders.length === 0 ? <p className="m-0 text-sm text-muted">{t("wcax.detail.noHolder")}</p> : null}
        {holders.slice(0, 3).map(holder => (
          <Detail key={holder.id} target={target} holder={holder} />
        ))}
      </div>
    </>
  );
}
