import { copyText } from "@/lib/copyText";
import { useState } from "react";
import { Link } from "wouter";
import { SolutionSteps } from "@/components/common/SolutionSteps";
import { buttonClass } from "@/components/ui/Button";
import { Check, ClipboardCopy, ExternalLink, Play, Timer } from "@/components/ui/Icon";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/StudioDialog";
import { IconButton } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatWcaRecordValue } from "../lib/wcaRecords";
import {
  practiceHref,
  replayHref,
  videoHref,
  type WrAttempt,
  type WrEntry,
  type WrKind,
} from "../lib/wrReconstructions";

export function CopyBlock({ label, text, mono = true, steps = false }: { label: string; text: string; mono?: boolean; steps?: boolean }) {
  const { t } = useLanguage();
  const [done, setDone] = useState(false);
  const copy = async () => {
    if (!(await copyText(text))) return;
    setDone(true);
    window.setTimeout(() => setDone(false), 1500);
  };
  return (
    <div className="rounded-panel bg-surface-2 p-3">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted">{label}</span>
        <IconButton
          label={done ? t("records.wr.copied") : t("records.wr.copy", { what: label })}
          icon={done ? <Check className="text-base text-success" /> : <ClipboardCopy className="text-base" />}
          onClick={copy}
          className="size-8 text-muted hover:bg-surface-3 hover:text-ink"
        />
      </div>
      {steps ? (
        <SolutionSteps text={text} ariaLabel={label} inset />
      ) : (
        <p className={`m-0 whitespace-pre-wrap break-words text-sm leading-relaxed ${mono ? "font-mono" : ""}`}>{text}</p>
      )}
    </div>
  );
}

export function Attempt({ eventId, kind, attempt }: { eventId: string; kind: WrKind; attempt: WrAttempt }) {
  const { t } = useLanguage();
  const replay = replayHref(eventId, attempt);
  const practice = practiceHref(eventId, attempt);
  const video = videoHref(attempt.source);
  const time = attempt.timeCs < 0 ? "DNF" : formatWcaRecordValue(eventId, "single", attempt.timeCs);
  return (
    <li className="flex flex-col gap-2">
      {kind === "average" ? (
        <p className="m-0 text-sm font-semibold tabular-nums">
          {t("records.wr.attempt", { n: attempt.n })} · {time}
        </p>
      ) : null}
      {attempt.scramble ? (
        <CopyBlock
          label={`${t("records.wr.scramble")}${attempt.scrambleSource === "reco" ? ` · ${t("records.wr.fromReco")}` : ` · ${t("records.wr.fromWca")}`}`}
          text={attempt.scramble}
        />
      ) : null}
      {attempt.solution ? (
        <>
          <CopyBlock label={t("records.wr.solution")} text={attempt.solution} steps />
          {attempt.source ? (
            <p className="m-0 text-xs text-muted">
              {t("records.wr.reconstructedBy", { by: attempt.source.by ?? "—" })} ·{" "}
              <a href={attempt.source.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
                {attempt.source.name}
              </a>
              {video ? (
                <>
                  {" · "}
                  <a href={video} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
                    {t("records.wr.video")}
                  </a>
                </>
              ) : null}
            </p>
          ) : null}
        </>
      ) : (
        <p className="m-0 text-xs text-muted">{t("records.wr.noSolution")}</p>
      )}
      {practice || replay ? (
        <div className="flex flex-wrap gap-2">
          {practice ? (
            <Link href={practice} className={buttonClass("soft", "sm")}>
              <Timer aria-hidden="true" />
              {t("records.wr.practice")}
            </Link>
          ) : null}
          {replay ? (
            <Link href={replay} className={buttonClass("soft", "sm")}>
              <Play aria-hidden="true" />
              {t("records.wr.replay")}
            </Link>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function EntrySection({ eventId, kind, entry }: { eventId: string; kind: WrKind; entry: WrEntry }) {
  const { t } = useLanguage();
  return (
    <section className="flex flex-col gap-3" aria-label={`${t(`wca.records.${kind}`)} · ${entry.holder.name}`}>
      <div>
        <h3 className="m-0 text-base font-semibold tracking-tight">
          {t(`wca.records.${kind}`)} · <span className="tabular-nums">{formatWcaRecordValue(eventId, kind, entry.valueCs)}</span>
        </h3>
        <p className="m-0 text-sm text-muted">
          <a
            href={`https://www.worldcubeassociation.org/persons/${entry.holder.wcaId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-ink hover:underline"
          >
            {entry.holder.name}
          </a>
          {" · "}
          <a
            href={`https://www.worldcubeassociation.org/competitions/${entry.competition.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            {entry.competition.name}
          </a>
          {" · "}
          {entry.competition.date}
        </p>
      </div>
      <ul className="m-0 flex list-none flex-col gap-5 p-0">
        {entry.attempts.map(attempt => (
          <Attempt key={attempt.n} eventId={eventId} kind={kind} attempt={attempt} />
        ))}
      </ul>
    </section>
  );
}

export function WrReconstructionDialog({
  eventId,
  eventName,
  entries,
  open,
  onOpenChange,
}: {
  eventId: string;
  eventName: string;
  entries: readonly WrEntry[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("records.wr.title", { event: eventName })}</DialogTitle>
          <DialogDescription>{t("records.wr.description")}</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto px-6 pb-4">
          {entries.map(entry => (
            <EntrySection key={`${entry.kind}-${entry.holder.wcaId}-${entry.competition.id}`} eventId={eventId} kind={entry.kind} entry={entry} />
          ))}
          <p className="m-0 text-xs leading-relaxed text-muted">
            {t("records.wr.sources")}{" "}
            <a href="https://reco.nz" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
              reco.nz <ExternalLink className="inline text-[0.9em]" aria-hidden="true" />
            </a>
          </p>
        </div>
        <DialogFooter>
          <button type="button" className={buttonClass("secondary", "md")} onClick={() => onOpenChange(false)}>
            {t("common.close")}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
