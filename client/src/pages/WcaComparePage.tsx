import { useState, type FormEvent } from "react";
import { Link } from "wouter";
import { Button, buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { PersonCircle } from "@/components/ui/Icon";
import { EmptyState, PageHeader, SkeletonList, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { wcaEventName } from "@/lib/wcaEvents";
import { cn } from "@/lib/utils";
import { flagEmoji } from "@/features/wca/lib/wcaCalendar";
import { formatWcaRecordValue } from "@/features/wca/lib/wcaRecords";

const WCA_ID = /^\d{4}[A-Z]{4}\d{2}$/;

function readIds() {
  const params = new URLSearchParams(window.location.search);
  return { a: (params.get("a") ?? "").toUpperCase(), b: (params.get("b") ?? "").toUpperCase() };
}

function Cell({ eventId, field, value, win }: { eventId: string; field: "single" | "average"; value: number | null; win: boolean }) {
  return (
    <td className="py-1.5 pr-2">
      <span className={cn("inline-block rounded-md px-2 py-0.5 tabular-nums", win ? "bg-primary-soft font-semibold text-ink" : "text-muted")}>
        {formatWcaRecordValue(eventId, field, value)}
      </span>
    </td>
  );
}

const better = (mine: number | null, other: number | null) => mine !== null && (other === null || mine < other);

export default function WcaComparePage() {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const [ids, setIds] = useState(readIds);
  const [draftA, setDraftA] = useState(ids.a);
  const [draftB, setDraftB] = useState(ids.b);
  const ready = WCA_ID.test(ids.a) && WCA_ID.test(ids.b);
  const query = useQuery(trpc.wca.compare.queryOptions({ a: ids.a, b: ids.b }, { enabled: ready, staleTime: 10 * 60 * 1000, retry: false }));
  const data = query.data;
  const canSubmit = WCA_ID.test(draftA.trim().toUpperCase()) && WCA_ID.test(draftB.trim().toUpperCase());

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = { a: draftA.trim().toUpperCase(), b: draftB.trim().toUpperCase() };
    window.history.replaceState(null, "", `/wca/compare?a=${next.a}&b=${next.b}`);
    setIds(next);
  };

  const h2h = data?.headToHead;
  const total = h2h ? Math.max(1, h2h.aWins + h2h.bWins + h2h.ties) : 1;
  return (
    <div className={pageContainerClass("narrow")}>
      <PageHeader
        title={t("wcax.compare.title")}
        description={t("wcax.compare.description")}
        compactOnMobile
        actions={
          <Link href="/wca?tab=rankings" className={buttonClass("secondary", "md")}>
            {t("wcax.backToSearch")}
          </Link>
        }
      />
      <form onSubmit={submit} className="mb-6 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <Input value={draftA} onChange={event => setDraftA(event.target.value)} placeholder="2016ABCD01" aria-label={t("wcax.compare.a")} maxLength={10} autoCapitalize="characters" />
        <Input value={draftB} onChange={event => setDraftB(event.target.value)} placeholder="2018EFGH02" aria-label={t("wcax.compare.b")} maxLength={10} autoCapitalize="characters" />
        <Button type="submit" variant="primary" size="md" disabled={!canSubmit}>
          {t("wcax.compare.submit")}
        </Button>
      </form>
      {!ready ? <EmptyState title={t("wcax.compare.empty")} /> : null}
      {ready && query.isLoading ? <SkeletonList rows={4} label={t("wcax.loading")} /> : null}
      {query.isError ? (
        <StatusFeedback tone="danger" title={t("wcax.failed")}>
          {errorMessage(query.error, t)}
        </StatusFeedback>
      ) : null}
      {data && h2h ? (
        <div className="flex flex-col gap-8">
          <div className="grid grid-cols-2 gap-4">
            {[data.a, data.b].map(person => (
              <Link key={person.wcaId} href={`/wca/persons/${person.wcaId}`} className="flex flex-col items-center gap-1 rounded-panel bg-surface px-3 py-4 text-center hover:bg-surface-2">
                {person.avatarUrl ? (
                  <img src={person.avatarUrl} alt="" className="h-16 w-16 rounded-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <PersonCircle className="text-6xl text-muted" aria-hidden="true" />
                )}
                <span className="text-base font-semibold text-ink">{person.name}</span>
                <span className="text-xs text-muted">{person.wcaId} · {flagEmoji(person.countryIso2)}</span>
                <span className="text-xs text-muted">
                  {t("wcax.compare.summary", { comps: person.competitionCount, medals: person.medals.total, records: person.records.total })}
                </span>
              </Link>
            ))}
          </div>

          <section>
            <h2 className="mb-2 mt-0 text-sm font-semibold tracking-tight text-ink">{t("wcax.compare.h2h")}</h2>
            {h2h.rounds === 0 ? (
              <p className="m-0 text-sm text-muted">{t("wcax.compare.never")}</p>
            ) : (
              <>
                <div className="flex items-end justify-between">
                  <span className="font-display text-4xl tabular-nums text-ink">{h2h.aWins}</span>
                  <span className="pb-1 text-xs text-muted">{t("wcax.compare.rounds", { rounds: h2h.rounds, comps: h2h.competitions, ties: h2h.ties })}</span>
                  <span className="font-display text-4xl tabular-nums text-ink">{h2h.bWins}</span>
                </div>
                <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={t("wcax.compare.h2h")}>
                  <div className="bg-primary" style={{ width: `${(h2h.aWins / total) * 100}%` }} />
                  <div className="bg-muted/40" style={{ width: `${(h2h.ties / total) * 100}%` }} />
                  <div className="ml-auto bg-ink" style={{ width: `${(h2h.bWins / total) * 100}%` }} />
                </div>
                <ul className="m-0 mt-4 flex list-none flex-col gap-1 p-0 text-sm">
                  {h2h.byEvent.slice(0, 6).map(entry => (
                    <li key={entry.eventId} className="grid grid-cols-[2rem_1fr_2rem] items-center gap-3 rounded-lg bg-surface-2/60 px-3 py-1.5">
                      <span className="tabular-nums font-semibold">{entry.aWins}</span>
                      <span className="text-center text-xs text-muted">{wcaEventName(entry.eventId, language)} · {t("wcax.compare.roundsShort", { count: entry.rounds })}</span>
                      <span className="text-right tabular-nums font-semibold">{entry.bWins}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section>
            <h2 className="mb-2 mt-0 text-sm font-semibold tracking-tight text-ink">{t("wcax.compare.pr")}</h2>
            {data.events.length === 0 ? (
              <p className="m-0 text-sm text-muted">{t("wcax.compare.noSharedEvents")}</p>
            ) : (
              <div className="w-full overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-xs text-muted">
                      <th scope="col" className="py-1 pr-3 font-semibold">{t("wca.mine.pr.event")}</th>
                      <th scope="col" className="py-1 pr-2 font-semibold">{t("wcax.compare.single", { n: "A" })}</th>
                      <th scope="col" className="py-1 pr-3 font-semibold">{t("wcax.compare.single", { n: "B" })}</th>
                      <th scope="col" className="py-1 pr-2 font-semibold">{t("wcax.compare.average", { n: "A" })}</th>
                      <th scope="col" className="py-1 font-semibold">{t("wcax.compare.average", { n: "B" })}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.events.map(row => (
                      <tr key={row.eventId} className="odd:bg-surface-2/60">
                        <th scope="row" className="py-1.5 pr-3 font-medium">{wcaEventName(row.eventId, language)}</th>
                        <Cell eventId={row.eventId} field="single" value={row.single.a} win={better(row.single.a, row.single.b)} />
                        <Cell eventId={row.eventId} field="single" value={row.single.b} win={better(row.single.b, row.single.a)} />
                        <Cell eventId={row.eventId} field="average" value={row.average.a} win={better(row.average.a, row.average.b)} />
                        <Cell eventId={row.eventId} field="average" value={row.average.b} win={better(row.average.b, row.average.a)} />
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
