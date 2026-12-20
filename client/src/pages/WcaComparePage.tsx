import { useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { Button, buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import {
  ArrowRight,
  PersonCircle,
  RefreshCw,
  Search,
  Swords,
  Trophy,
} from "@/components/ui/Icon";
import {
  EmptyState,
  Field,
  PageHeader,
  SectionCard,
  SkeletonCard,
  StatusFeedback,
  pageContainerClass,
} from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { wcaEventName, wcaEventShortName } from "@/lib/wcaEvents";
import { cn } from "@/lib/utils";
import { flagEmoji } from "@/features/wca/lib/wcaCalendar";
import { formatWcaRecordValue } from "@/features/wca/lib/wcaRecords";

const WCA_ID = /^\d{4}[A-Z]{4}\d{2}$/;
const KNOWN_ROUND_IDS = new Set(["0", "1", "2", "3", "b", "c", "d", "e", "f", "g", "h"]);
const DEFAULT_VISIBLE_EVENTS = 6;

type Side = "a" | "b";

type PersonSummary = {
  wcaId: string;
  name: string;
  countryIso2: string;
  countryName: string;
  avatarUrl: string | null;
  competitionCount: number;
  medals: { gold: number; silver: number; bronze: number; total: number };
  records: { total: number };
};

function readIds() {
  const params = new URLSearchParams(window.location.search);
  return {
    a: (params.get("a") ?? "").trim().toUpperCase(),
    b: (params.get("b") ?? "").trim().toUpperCase(),
  };
}

function shortDisplayName(name: string): string {
  const cleaned = name.replace(/\([^)]*\)/g, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return cleaned || name;
  return `${parts[0]} ${parts[parts.length - 1]}`;
}

function better(mine: number | null, other: number | null) {
  return mine !== null && (other === null || mine < other);
}

function pct(part: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

function PlayerDot({ side }: { side: Side }) {
  return (
    <span
      className={cn(
        "inline-block size-2.5 shrink-0 rounded-full",
        side === "a" ? "bg-primary" : "bg-accent",
      )}
      aria-hidden="true"
    />
  );
}

function ValueChip({
  eventId,
  field,
  value,
  win,
  side,
}: {
  eventId: string;
  field: "single" | "average";
  value: number | null;
  win: boolean;
  side: Side;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs tabular-nums sm:text-sm",
        win
          ? side === "a"
            ? "bg-primary-soft font-semibold text-primary"
            : "bg-accent-soft font-semibold text-accent"
          : "text-muted",
      )}
    >
      {formatWcaRecordValue(eventId, field, value)}
    </span>
  );
}

function PlayerCard({
  person,
  side,
  leadState,
  t,
}: {
  person: PersonSummary;
  side: Side;
  leadState: "leading" | "tied" | "trailing" | "none";
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  const accentText = side === "a" ? "text-primary" : "text-accent";
  const accentSoft = side === "a" ? "bg-primary-soft" : "bg-accent-soft";
  const accentBar = side === "a" ? "bg-primary" : "bg-accent";
  const medalText =
    person.medals.total > 0
      ? t("wcax.compare.medalsBreakdown", {
          gold: person.medals.gold,
          silver: person.medals.silver,
          bronze: person.medals.bronze,
        })
      : null;

  return (
    <Link
      href={`/wca/persons/${person.wcaId}`}
      className="group flex h-full flex-col gap-4 overflow-hidden rounded-card bg-surface p-5 text-left transition-colors hover:bg-surface-2"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="relative shrink-0">
            {person.avatarUrl ? (
              <img
                src={person.avatarUrl}
                alt=""
                className="size-16 rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="grid size-16 place-items-center rounded-full bg-surface-2 text-muted">
                <PersonCircle className="text-4xl" aria-hidden="true" />
              </span>
            )}
            <span
              className={cn(
                "absolute bottom-0 right-0 size-4 rounded-full",
                accentBar,
              )}
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate font-display text-xl font-bold tracking-tight text-ink">
                {person.name}
              </span>
            </div>
            <p className="m-0 mt-0.5 font-mono text-xs text-muted">
              {person.wcaId}
            </p>
            <p className="m-0 mt-1 text-xs text-muted">
              {flagEmoji(person.countryIso2)} {person.countryName}
            </p>
          </div>
        </div>
        {leadState === "leading" ? (
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
              accentSoft,
              accentText,
            )}
          >
            <Trophy className="text-xs" aria-hidden="true" />
            {t("wcax.compare.leading")}
          </span>
        ) : leadState === "tied" ? (
          <span className="inline-flex shrink-0 items-center rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-muted">
            {t("wcax.compare.tied")}
          </span>
        ) : null}
      </div>

      <dl className="m-0 grid grid-cols-3 gap-2">
        <div className="rounded-panel bg-surface-2 px-3 py-2.5 group-hover:bg-surface-3">
          <dt className="text-xs font-medium text-muted">
            {t("wcax.person.competitions")}
          </dt>
          <dd className="m-0 mt-0.5 font-display text-xl font-bold tabular-nums text-ink">
            {person.competitionCount.toLocaleString("en-US")}
          </dd>
        </div>
        <div className="rounded-panel bg-surface-2 px-3 py-2.5 group-hover:bg-surface-3">
          <dt className="text-xs font-medium text-muted">
            {t("wcax.person.medals")}
          </dt>
          <dd className="m-0 mt-0.5 font-display text-xl font-bold tabular-nums text-ink">
            {person.medals.total.toLocaleString("en-US")}
          </dd>
          {medalText ? (
            <p className="m-0 mt-0.5 text-xs tabular-nums text-muted">
              {medalText}
            </p>
          ) : null}
        </div>
        <div className="rounded-panel bg-surface-2 px-3 py-2.5 group-hover:bg-surface-3">
          <dt className="text-xs font-medium text-muted">
            {t("wcax.person.records")}
          </dt>
          <dd className="m-0 mt-0.5 font-display text-xl font-bold tabular-nums text-ink">
            {person.records.total.toLocaleString("en-US")}
          </dd>
        </div>
      </dl>
    </Link>
  );
}

export default function WcaComparePage() {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const [ids, setIds] = useState(readIds);
  const [draftA, setDraftA] = useState(ids.a);
  const [draftB, setDraftB] = useState(ids.b);
  const [tried, setTried] = useState(false);
  const [showAllEvents, setShowAllEvents] = useState(false);
  const inputARef = useRef<HTMLInputElement>(null);
  const inputBRef = useRef<HTMLInputElement>(null);

  const normalizedDraftA = draftA.trim().toUpperCase();
  const normalizedDraftB = draftB.trim().toUpperCase();
  const draftAValid = WCA_ID.test(normalizedDraftA);
  const draftBValid = WCA_ID.test(normalizedDraftB);
  const ready = WCA_ID.test(ids.a) && WCA_ID.test(ids.b);

  const query = useQuery(
    trpc.wca.compare.queryOptions(
      { a: ids.a, b: ids.b },
      { enabled: ready, staleTime: 10 * 60 * 1000, retry: false },
    ),
  );
  const data = query.data;
  const h2h = data?.headToHead;

  const errorA = tried && !draftAValid ? t("wcax.compare.invalidId") : undefined;
  const errorB = tried && !draftBValid ? t("wcax.compare.invalidId") : undefined;

  const pushUrl = (nextA: string, nextB: string) => {
    const params = new URLSearchParams();
    if (nextA) params.set("a", nextA);
    if (nextB) params.set("b", nextB);
    const search = params.toString();
    window.history.replaceState(null, "", search ? `/wca/compare?${search}` : "/wca/compare");
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!draftAValid || !draftBValid) {
      setTried(true);
      (!draftAValid ? inputARef.current : inputBRef.current)?.focus();
      return;
    }
    setTried(false);
    setShowAllEvents(false);
    pushUrl(normalizedDraftA, normalizedDraftB);
    setIds({ a: normalizedDraftA, b: normalizedDraftB });
  };

  const swap = () => {
    setDraftA(draftB);
    setDraftB(draftA);
    setTried(false);
    if (ready) {
      const next = { a: ids.b, b: ids.a };
      pushUrl(next.a, next.b);
      setIds(next);
    }
  };

  const prLeads = useMemo(() => {
    if (!data) return { aSingle: 0, bSingle: 0, aAvg: 0, bAvg: 0 };
    let aSingle = 0;
    let bSingle = 0;
    let aAvg = 0;
    let bAvg = 0;
    for (const row of data.events) {
      if (better(row.single.a, row.single.b)) aSingle += 1;
      if (better(row.single.b, row.single.a)) bSingle += 1;
      if (better(row.average.a, row.average.b)) aAvg += 1;
      if (better(row.average.b, row.average.a)) bAvg += 1;
    }
    return { aSingle, bSingle, aAvg, bAvg };
  }, [data]);

  const totalRounds = h2h ? Math.max(1, h2h.aWins + h2h.bWins + h2h.ties) : 1;
  const visibleByEvent = h2h
    ? showAllEvents
      ? h2h.byEvent
      : h2h.byEvent.slice(0, DEFAULT_VISIBLE_EVENTS)
    : [];
  const hiddenEventCount = h2h ? Math.max(0, h2h.byEvent.length - DEFAULT_VISIBLE_EVENTS) : 0;

  const leadA: "leading" | "tied" | "trailing" | "none" =
    !h2h || h2h.rounds === 0
      ? "none"
      : h2h.aWins > h2h.bWins
        ? "leading"
        : h2h.aWins === h2h.bWins
          ? "tied"
          : "trailing";
  const leadB: "leading" | "tied" | "trailing" | "none" =
    !h2h || h2h.rounds === 0
      ? "none"
      : h2h.bWins > h2h.aWins
        ? "leading"
        : h2h.aWins === h2h.bWins
          ? "tied"
          : "trailing";

  const shortA = data ? shortDisplayName(data.a.name) : "A";
  const shortB = data ? shortDisplayName(data.b.name) : "B";

  const roundLabel = (roundTypeId: string) =>
    KNOWN_ROUND_IDS.has(roundTypeId)
      ? t(`wcax.compare.round.${roundTypeId}`)
      : roundTypeId.toUpperCase();

  return (
    <div className={pageContainerClass("default")}>
      <PageHeader
        title={t("wcax.compare.title")}
        description={t("wcax.compare.description")}
        compactOnMobile
      />

      <section
        aria-label={t("wcax.compare.title")}
        className="mb-6 rounded-card bg-surface p-4 sm:p-6"
      >
        <form
          onSubmit={submit}
          noValidate
          className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] md:items-end"
        >
          <Field
            id="compare-wca-a"
            label={
              <span className="inline-flex items-center gap-2">
                <PlayerDot side="a" />
                {t("wcax.compare.a")}
              </span>
            }
            error={errorA}
          >
            <Input
              ref={inputARef}
              id="compare-wca-a"
              value={draftA}
              onChange={event => setDraftA(event.target.value.toUpperCase())}
              placeholder="2016ABCD01"
              maxLength={10}
              autoCapitalize="characters"
              spellCheck={false}
              aria-invalid={errorA ? true : undefined}
              className="font-mono uppercase tracking-wider"
            />
          </Field>

          <div className="flex justify-center md:pb-0.5">
            <Button
              type="button"
              variant="soft"
              size="md"
              onClick={swap}
              aria-label={t("wcax.compare.swap")}
              title={t("wcax.compare.swap")}
              icon={<RefreshCw className="text-sm" aria-hidden="true" />}
              className="px-3"
            >
              <span className="md:sr-only">{t("wcax.compare.swap")}</span>
            </Button>
          </div>

          <Field
            id="compare-wca-b"
            label={
              <span className="inline-flex items-center gap-2">
                <PlayerDot side="b" />
                {t("wcax.compare.b")}
              </span>
            }
            error={errorB}
          >
            <Input
              ref={inputBRef}
              id="compare-wca-b"
              value={draftB}
              onChange={event => setDraftB(event.target.value.toUpperCase())}
              placeholder="2018EFGH02"
              maxLength={10}
              autoCapitalize="characters"
              spellCheck={false}
              aria-invalid={errorB ? true : undefined}
              className="font-mono uppercase tracking-wider"
            />
          </Field>

          <div className="md:pb-0.5">
            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full md:w-auto"
              icon={<Swords className="text-sm" aria-hidden="true" />}
            >
              {t("wcax.compare.submit")}
            </Button>
          </div>
        </form>

        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <Link
            href="/wca?tab=rankings"
            className={cn(buttonClass("link", "plain"), "inline-flex items-center gap-1.5 text-xs")}
          >
            <Search className="text-xs" aria-hidden="true" />
            {t("wcax.compare.findIds")}
          </Link>
        </div>
      </section>

      {!ready ? (
        <EmptyState
          icon={<Swords aria-hidden="true" />}
          title={t("wcax.compare.empty")}
          description={t("wcax.compare.emptyHint")}
          action={
            <Link
              href="/wca?tab=rankings"
              className={buttonClass("secondary", "md")}
            >
              <Search className="text-sm" aria-hidden="true" />
              {t("wcax.compare.findIds")}
            </Link>
          }
        />
      ) : null}

      {ready && query.isLoading ? (
        <div className="flex flex-col gap-6" role="status" aria-label={t("wcax.loading")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <SkeletonCard lines={3} label={t("wcax.loading")} />
            <SkeletonCard lines={3} label={t("wcax.loading")} />
          </div>
          <SkeletonCard lines={4} label={t("wcax.loading")} />
          <SkeletonCard lines={5} label={t("wcax.loading")} />
        </div>
      ) : null}

      {query.isError ? (
        <StatusFeedback
          tone="danger"
          title={t("wcax.failed")}
          onRetry={() => void query.refetch()}
        >
          {errorMessage(query.error, t)}
        </StatusFeedback>
      ) : null}

      {data && h2h ? (
        <div className="flex flex-col gap-6">
          <section
            aria-label={t("wcax.compare.title")}
            className="grid items-stretch gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-4"
          >
            <PlayerCard person={data.a} side="a" leadState={leadA} t={t} />
            <div className="flex items-center justify-center" aria-hidden="true">
              <span className="grid size-11 place-items-center rounded-full bg-surface-2 font-display text-sm font-bold tracking-wide text-muted">
                VS
              </span>
            </div>
            <PlayerCard person={data.b} side="b" leadState={leadB} t={t} />
          </section>

          <SectionCard
            title={t("wcax.compare.h2h")}
            description={h2h.rounds > 0 ? t("wcax.compare.h2hDescription") : undefined}
          >
            {h2h.rounds === 0 ? (
              <p className="m-0 text-sm text-muted">{t("wcax.compare.never")}</p>
            ) : (
              <div className="flex flex-col gap-6">
                <div>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-3">
                    <div className="flex flex-col items-start">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                        <PlayerDot side="a" />
                        <span className="truncate">{shortA}</span>
                      </span>
                      <span className="font-display text-4xl font-bold leading-none tabular-nums text-ink sm:text-5xl">
                        {h2h.aWins}
                      </span>
                    </div>

                    <span className="mb-1 rounded-full bg-surface-2 px-3 py-1 text-center text-xs font-semibold text-muted">
                      {t("wcax.compare.rounds", {
                        rounds: h2h.rounds,
                        comps: h2h.competitions,
                        ties: h2h.ties,
                      })}
                    </span>

                    <div className="flex flex-col items-end">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                        <span className="truncate">{shortB}</span>
                        <PlayerDot side="b" />
                      </span>
                      <span className="font-display text-4xl font-bold leading-none tabular-nums text-ink sm:text-5xl">
                        {h2h.bWins}
                      </span>
                    </div>
                  </div>

                  <div
                    className="mt-3 flex h-3.5 overflow-hidden rounded-full bg-surface-3"
                    role="img"
                    aria-label={`${shortA} ${h2h.aWins} - ${h2h.ties} - ${h2h.bWins} ${shortB}`}
                  >
                    {h2h.aWins > 0 ? (
                      <div
                        className="bg-primary transition-all"
                        style={{ width: `${(h2h.aWins / totalRounds) * 100}%` }}
                      />
                    ) : null}
                    {h2h.ties > 0 ? (
                      <div
                        className="bg-surface-3"
                        style={{ width: `${(h2h.ties / totalRounds) * 100}%` }}
                      />
                    ) : null}
                    {h2h.bWins > 0 ? (
                      <div
                        className="ml-auto bg-accent transition-all"
                        style={{ width: `${(h2h.bWins / totalRounds) * 100}%` }}
                      />
                    ) : null}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-muted">
                    <span>
                      {t("wcax.compare.wins")}: {pct(h2h.aWins, totalRounds)}%
                    </span>
                    <span>
                      {t("wcax.compare.ties")}: {h2h.ties}
                    </span>
                    <span>
                      {t("wcax.compare.wins")}: {pct(h2h.bWins, totalRounds)}%
                    </span>
                  </div>
                </div>

                <div className={h2h.recent.length > 0 ? "grid gap-6 lg:grid-cols-2" : "flex flex-col"}>
                  <div>
                    <h3 className="m-0 mb-3 text-sm font-semibold text-ink">
                      {t("wcax.compare.byEvent")}
                    </h3>
                    <ul className="m-0 flex list-none flex-col gap-2 p-0">
                      {visibleByEvent.map(entry => {
                        const eventTotal = Math.max(1, entry.rounds);
                        const eventTies = Math.max(0, entry.rounds - entry.aWins - entry.bWins);
                        return (
                          <li
                            key={entry.eventId}
                            className="flex flex-col gap-2 rounded-panel bg-surface-2 px-3.5 py-2.5"
                          >
                            <div className="grid grid-cols-[2rem_minmax(0,1fr)_2rem] items-center gap-2 text-sm">
                              <span
                                className={cn(
                                  "font-bold tabular-nums",
                                  entry.aWins > entry.bWins ? "text-primary" : "text-ink",
                                )}
                              >
                                {entry.aWins}
                              </span>
                              <span className="truncate text-center text-xs font-medium text-muted">
                                {wcaEventName(entry.eventId, language)} ·{" "}
                                {t("wcax.compare.roundsShort", { count: entry.rounds })}
                              </span>
                              <span
                                className={cn(
                                  "text-right font-bold tabular-nums",
                                  entry.bWins > entry.aWins ? "text-accent" : "text-ink",
                                )}
                              >
                                {entry.bWins}
                              </span>
                            </div>
                            <div
                              className="flex h-2 overflow-hidden rounded-full bg-surface-3"
                              aria-hidden="true"
                            >
                              {entry.aWins > 0 ? (
                                <div
                                  className="bg-primary"
                                  style={{ width: `${(entry.aWins / eventTotal) * 100}%` }}
                                />
                              ) : null}
                              {eventTies > 0 ? (
                                <div
                                  className="bg-surface-3"
                                  style={{ width: `${(eventTies / eventTotal) * 100}%` }}
                                />
                              ) : null}
                              {entry.bWins > 0 ? (
                                <div
                                  className="ml-auto bg-accent"
                                  style={{ width: `${(entry.bWins / eventTotal) * 100}%` }}
                                />
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                    {hiddenEventCount > 0 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="mt-2"
                        onClick={() => setShowAllEvents(value => !value)}
                      >
                        {showAllEvents
                          ? t("wcax.compare.showLess")
                          : t("wcax.showMoreRows", { count: hiddenEventCount })}
                      </Button>
                    ) : null}
                  </div>

                  {h2h.recent.length > 0 ? (
                    <div>
                      <h3 className="m-0 mb-3 text-sm font-semibold text-ink">
                        {t("wcax.compare.recent")}
                      </h3>
                      <ul className="m-0 flex list-none flex-col gap-2 p-0">
                        {h2h.recent.map((match, index) => {
                          const aWon = match.aPos < match.bPos;
                          const bWon = match.bPos < match.aPos;
                          return (
                            <li
                              key={`${match.competitionId}-${match.eventId}-${match.roundTypeId}-${index}`}
                            >
                              <Link
                                href={`/wca/competitions/${match.competitionId}`}
                                className="flex items-center justify-between gap-3 rounded-panel bg-surface-2 px-3.5 py-2.5 transition-colors hover:bg-surface-3"
                              >
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-ink">
                                      {wcaEventShortName(match.eventId, language)}
                                    </span>
                                    <span className="text-xs font-medium text-muted">
                                      {roundLabel(match.roundTypeId)}
                                    </span>
                                  </div>
                                  <p className="m-0 mt-1 truncate text-xs text-muted">
                                    {match.competitionId}
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5 tabular-nums">
                                  <span
                                    className={cn(
                                      "rounded-full px-2.5 py-1 text-xs font-semibold",
                                      aWon
                                        ? "bg-primary-soft text-primary"
                                        : "bg-surface text-muted",
                                    )}
                                  >
                                    #{match.aPos}
                                  </span>
                                  <span
                                    className={cn(
                                      "rounded-full px-2.5 py-1 text-xs font-semibold",
                                      bWon
                                        ? "bg-accent-soft text-accent"
                                        : "bg-surface text-muted",
                                    )}
                                  >
                                    #{match.bPos}
                                  </span>
                                  <ArrowRight
                                    className="text-xs text-muted"
                                    aria-hidden="true"
                                  />
                                </div>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : null}
                </div>
              </div>
            )}
          </SectionCard>

          <SectionCard
            title={t("wcax.compare.pr")}
            description={
              data.events.length > 0
                ? t("wcax.compare.prSummary", { count: data.events.length })
                : undefined
            }
          >
            {data.events.length === 0 ? (
              <p className="m-0 text-sm text-muted">
                {t("wcax.compare.noSharedEvents")}
              </p>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary tabular-nums">
                    <PlayerDot side="a" />
                    {t("wcax.compare.prLeads", {
                      name: shortA,
                      single: prLeads.aSingle,
                      avg: prLeads.aAvg,
                    })}
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent tabular-nums">
                    <PlayerDot side="b" />
                    {t("wcax.compare.prLeads", {
                      name: shortB,
                      single: prLeads.bSingle,
                      avg: prLeads.bAvg,
                    })}
                  </span>
                </div>

                {/* Desktop table */}
                <div className="hidden w-full overflow-x-auto sm:block">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="text-xs text-muted">
                        <th scope="col" className="py-2 pr-4 font-semibold">
                          {t("wca.mine.pr.event")}
                        </th>
                        <th scope="col" className="py-2 pr-2 font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <PlayerDot side="a" />
                            {t("wcax.compare.single", { n: shortA })}
                          </span>
                        </th>
                        <th scope="col" className="py-2 pr-4 font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <PlayerDot side="b" />
                            {t("wcax.compare.single", { n: shortB })}
                          </span>
                        </th>
                        <th scope="col" className="py-2 pr-2 font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <PlayerDot side="a" />
                            {t("wcax.compare.average", { n: shortA })}
                          </span>
                        </th>
                        <th scope="col" className="py-2 font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <PlayerDot side="b" />
                            {t("wcax.compare.average", { n: shortB })}
                          </span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.events.map(row => (
                        <tr key={row.eventId} className="odd:bg-surface-2">
                          <th
                            scope="row"
                            className="rounded-l-field py-2.5 pl-3 pr-4 font-medium text-ink"
                          >
                            {wcaEventName(row.eventId, language)}
                          </th>
                          <td className="py-2 pr-2">
                            <ValueChip
                              eventId={row.eventId}
                              field="single"
                              value={row.single.a}
                              win={better(row.single.a, row.single.b)}
                              side="a"
                            />
                          </td>
                          <td className="py-2 pr-4">
                            <ValueChip
                              eventId={row.eventId}
                              field="single"
                              value={row.single.b}
                              win={better(row.single.b, row.single.a)}
                              side="b"
                            />
                          </td>
                          <td className="py-2 pr-2">
                            <ValueChip
                              eventId={row.eventId}
                              field="average"
                              value={row.average.a}
                              win={better(row.average.a, row.average.b)}
                              side="a"
                            />
                          </td>
                          <td className="rounded-r-field py-2 pr-3">
                            <ValueChip
                              eventId={row.eventId}
                              field="average"
                              value={row.average.b}
                              win={better(row.average.b, row.average.a)}
                              side="b"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile stacked event cards */}
                <ul className="m-0 flex list-none flex-col gap-2 p-0 sm:hidden">
                  {data.events.map(row => (
                    <li
                      key={row.eventId}
                      className="flex flex-col gap-2.5 rounded-panel bg-surface-2 p-3.5"
                    >
                      <p className="m-0 font-display text-sm font-bold text-ink">
                        {wcaEventName(row.eventId, language)}
                      </p>
                      <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
                        <span className="text-xs font-medium text-muted">
                          {t("wcax.compare.singleLabel")}
                        </span>
                        <div className="flex justify-start">
                          <ValueChip
                            eventId={row.eventId}
                            field="single"
                            value={row.single.a}
                            win={better(row.single.a, row.single.b)}
                            side="a"
                          />
                        </div>
                        <div className="flex justify-end">
                          <ValueChip
                            eventId={row.eventId}
                            field="single"
                            value={row.single.b}
                            win={better(row.single.b, row.single.a)}
                            side="b"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
                        <span className="text-xs font-medium text-muted">
                          {t("wcax.compare.averageLabel")}
                        </span>
                        <div className="flex justify-start">
                          <ValueChip
                            eventId={row.eventId}
                            field="average"
                            value={row.average.a}
                            win={better(row.average.a, row.average.b)}
                            side="a"
                          />
                        </div>
                        <div className="flex justify-end">
                          <ValueChip
                            eventId={row.eventId}
                            field="average"
                            value={row.average.b}
                            win={better(row.average.b, row.average.a)}
                            side="b"
                          />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </SectionCard>
        </div>
      ) : null}
    </div>
  );
}
