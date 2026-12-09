import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button, buttonClass } from "@/components/ui/Button";
import { Check, Copy } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { wcaEventName } from "@/lib/wcaEvents";
import type { ExportScrambleGroup } from "../../../../../shared/wcaExport";
import { solverLinkFor, timerLinkFor } from "../lib/scrambleLinks";

function ScrambleRow({ eventId, label, scramble }: { eventId: string; label: string; scramble: string }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const timer = timerLinkFor(eventId, scramble);
  const solver = solverLinkFor(eventId, scramble);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(scramble);
      setCopied(true);
      setTimeout(() => setCopied(false), 1_500);
    } catch {
      window.prompt(t("caseScramble.manual"), scramble);
    }
  };
  return (
    <li className="flex flex-col gap-2 rounded-panel bg-surface-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
      <span className="w-20 shrink-0 text-xs font-semibold text-muted">{label}</span>
      <p className="m-0 min-w-0 flex-1 break-words font-mono text-sm text-ink" data-testid="wca-scramble-text">
        {scramble}
      </p>
      <div className="flex shrink-0 gap-2">
        <Button variant="soft" size="sm" type="button" onClick={() => void copy()}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? t("caseScramble.copied") : t("wcax.scr.copy")}
        </Button>
        {timer ? (
          <Link href={timer} className={buttonClass("soft", "sm")}>
            {t("wcax.scr.timer")}
          </Link>
        ) : null}
        {solver ? (
          <Link href={solver} className={buttonClass("soft", "sm")}>
            {t("wcax.scr.solver")}
          </Link>
        ) : null}
      </div>
    </li>
  );
}

function GroupList({ eventId, group }: { eventId: string; group: ExportScrambleGroup }) {
  const { t } = useLanguage();
  const multi = eventId === "333mbf";
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {group.scrambles.map((scramble, index) => (
        <ScrambleRow key={`s${index}`} eventId={eventId} scramble={scramble} label={multi ? t("wcax.scr.cube", { n: index + 1 }) : t("wcax.scr.attempt", { n: index + 1 })} />
      ))}
      {group.extras.map((scramble, index) => (
        <ScrambleRow key={`x${index}`} eventId={eventId} scramble={scramble} label={t("wcax.scr.extra", { n: index + 1 })} />
      ))}
    </ul>
  );
}

// Official scrambles of a finished competition, by event, round and group.
export function ScramblesView({ competitionId }: { competitionId: string }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const query = useQuery(trpc.wca.competitionScrambles.queryOptions({ id: competitionId }, { staleTime: 30 * 60 * 1000, retry: false }));
  const [eventId, setEventId] = useState("");
  const [roundId, setRoundId] = useState("");
  const [groupId, setGroupId] = useState("");
  const events = useMemo(() => query.data?.events ?? [], [query.data]);
  if (query.isLoading) return <SkeletonList rows={4} label={t("wcax.loading")} />;
  if (query.isError)
    return (
      <StatusFeedback tone="danger" title={t("wcax.failed")}>
        {errorMessage(query.error, t)}
      </StatusFeedback>
    );
  if (events.length === 0) return <p className="m-0 text-sm text-muted">{t("wcax.scr.empty")}</p>;
  const event = events.find(item => item.eventId === eventId) ?? events[0]!;
  const round = event.rounds.find(item => item.roundTypeId === roundId) ?? event.rounds[0]!;
  const group = round.groups.find(item => item.id === groupId) ?? round.groups[0]!;
  const pick = (next: { event?: string; round?: string; group?: string }) => {
    setEventId(next.event ?? event.eventId);
    setRoundId(next.round ?? "");
    setGroupId(next.group ?? "");
  };
  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-xs text-muted">{t("wcax.scr.note")}</p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Select
          value={event.eventId}
          onChange={e => pick({ event: e.target.value })}
          aria-label={t("wcax.event")}
          className="w-full sm:w-56"
        >
          {events.map(item => (
            <option key={item.eventId} value={item.eventId}>
              {wcaEventName(item.eventId, language)}
            </option>
          ))}
        </Select>
        {event.rounds.length > 1 ? (
          <Select
            value={round.roundTypeId}
            onChange={e => pick({ round: e.target.value })}
            aria-label={t("wca.mine.round.col.round")}
            className="w-full sm:w-44"
          >
            {event.rounds.map(item => (
              <option key={item.roundTypeId} value={item.roundTypeId}>
                {t(`wca.mine.round.${item.roundTypeId}`)}
              </option>
            ))}
          </Select>
        ) : null}
      </div>
      {round.groups.length > 1 ? (
        <div role="tablist" aria-label={t("wcax.scr.group")} className="flex flex-wrap gap-2">
          {round.groups.map(item => (
            <Button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === group.id}
              variant={item.id === group.id ? "selected" : "secondary"}
              size="sm"
              onClick={() => pick({ round: round.roundTypeId, group: item.id })}
            >
              {t("wcax.scr.groupN", { id: item.id })}
            </Button>
          ))}
        </div>
      ) : null}
      <GroupList eventId={event.eventId} group={group} />
    </div>
  );
}
