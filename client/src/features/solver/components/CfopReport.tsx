import { copyText } from "@/lib/copyText";
import { MoveChip, moveStateAt } from "@/components/common/MoveChip";
import { useState } from "react";
import { toast } from "sonner";
import {
  CheckCircleFill,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  FileJson,
  Info,
} from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/StudioUI";
import { simplePhase, useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import {
  exportCFOPJson,
  formatSolutionText,
  phaseLessonUrl,
  phaseStudyNote,
  phaseCaseLabel,
} from "../lib/solverPresentation";
import type { CrossColor, SolverResult } from "@/lib/solverRuntime";
import { Button } from "@/components/ui/Button";

const COLLAPSED_PHASES = 4;
type Phase = SolverResult["phases"][number];

export const CROSS_COLOR_KEY: Record<string, string> = {
  U: "settings.color.yellow",
  R: "settings.color.orange",
  F: "settings.color.green",
  D: "settings.color.white",
  L: "settings.color.red",
  B: "settings.color.blue",
};

export function CfopReport({
  result,
  setupRotation,
  crossColor,
  language,
  activePhase,
  cursor,
  onSelectPhase,
  onSelectMove,
  showAllInitially = false,
}: {
  result: SolverResult;
  setupRotation?: string;
  crossColor?: CrossColor;
  language: "vi" | "en";
  activePhase: string | null;
  cursor: number;
  onSelectPhase: (phase: Phase) => void;
  onSelectMove: (moveIndex: number) => void;
  showAllInitially?: boolean;
}) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(showAllInitially);
  const stages = result.phases.filter(phase => phase.moves.length > 0).length;
  const hidden = Math.max(0, result.phases.length - COLLAPSED_PHASES);
  const activeIndex = result.phases.findIndex(
    phase => phase.name === activePhase
  );
  const visible =
    expanded || activeIndex >= COLLAPSED_PHASES
      ? result.phases
      : result.phases.slice(0, COLLAPSED_PHASES);
  const showToggle =
    hidden > 0 && !(activeIndex >= COLLAPSED_PHASES && !expanded);

  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <p className="mb-0 text-sm text-muted">
          {result.trace.length} {t("home.turnsUnit")} ·{" "}
          {t("home.stages", { count: stages })}
        </p>
        <div className="flex items-center gap-2">
          <IconButton
            label={t("home.copySolution")}
            icon={<ClipboardCopy className="text-base" />}
            onClick={async () => {
              if (await copyText(formatSolutionText(result, language, setupRotation))) toast.success(t("home.solutionCopied"));
              else toast.error(t("home.solutionCopyFailed"));
            }}
            className="rounded-full bg-surface-2 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-3"
          />
          <IconButton
            label={t("home.saveSteps")}
            icon={<FileJson className="text-base" />}
            onClick={() => exportCFOPJson(result, crossColor)}
            className="rounded-full bg-surface-2 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-3"
          />
        </div>
      </div>
      {setupRotation !== undefined && crossColor ? (
        <div className="mb-2 flex flex-wrap items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm text-ink">
          {setupRotation ? <span className="font-semibold">{t("home.setupRotationLabel")}</span> : null}
          {setupRotation ? (
            <code className="rounded-md bg-surface px-2 py-0.5 font-mono font-semibold">
              {setupRotation}
            </code>
          ) : null}
          <span className="text-muted">
            {setupRotation
              ? t("home.setupRotationHint", {
                  color: t(CROSS_COLOR_KEY[crossColor] ?? ""),
                })
              : t("home.setupRotationNone", {
                  color: t(CROSS_COLOR_KEY[crossColor] ?? ""),
                })}
          </span>
        </div>
      ) : null}
      {visible.map((phase, index) => (
        <CfopPhaseRow
          key={phase.name}
          phase={phase}
          index={index}
          language={language}
          selected={activePhase === phase.name}
          cursor={cursor}
          onSelect={onSelectPhase}
          onSelectMove={onSelectMove}
        />
      ))}
      {showToggle ? (
        <Button
          variant="soft"
          className="mt-2 flex w-full py-2.5 text-primary"
          type="button"

          aria-expanded={expanded}
          onClick={() => setExpanded(value => !value)}
        >
          {expanded ? t("home.fewerSteps") : t("home.moreSteps")}
          {expanded ? (
            <ChevronUp className="text-base" aria-hidden="true" />
          ) : (
            <ChevronDown className="text-base" aria-hidden="true" />
          )}
        </Button>
      ) : null}
    </section>
  );
}

function CfopPhaseRow({
  phase,
  index,
  language,
  selected,
  cursor,
  onSelect,
  onSelectMove,
}: {
  phase: Phase;
  index: number;
  language: "vi" | "en";
  selected: boolean;
  cursor: number;
  onSelect: (phase: Phase) => void;
  onSelectMove: (moveIndex: number) => void;
}) {
  const { t } = useLanguage();
  const notation = phase.algorithm || phase.moves.join(" ") || "—";
  const studyNote = phaseStudyNote(phase.name, language);
  const lessonUrl = phaseLessonUrl(phase.name);
  const invariantOK = phase.valid_after && phase.predicate_after;
  const compactName = simplePhase(phase.name, language);
  return (
    <article
      className={cn(
        "mb-2 rounded-panel px-3 py-2.5 transition",
        selected ? "bg-primary-soft/60" : "bg-surface-2"
      )}
    >
      {/* Một giai đoạn một dòng: số, tên, các nước, nút. Màn hẹp thì các nước xuống dòng dưới. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button
          type="button"
          variant={selected ? "selected" : "soft"}
          size="plain"
          className={cn(
            "grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-bold tabular-nums desk:h-9 desk:w-9",
            !selected && "bg-surface text-muted"
          )}
          onClick={() => onSelect(phase)}
          aria-label={`${index + 1} ${compactName}`}
        >
          {String(index + 1).padStart(2, "0")}
        </Button>
        <button
          type="button"
          onClick={() => onSelect(phase)}
          className="min-w-0 shrink-0 text-left text-ink sm:w-28"
        >
          <strong className="block text-sm font-semibold sm:text-base">
            {compactName}
            {phaseCaseLabel(phase.name, phase.case_id) ? (
              <span className="ml-2 text-xs font-semibold text-muted">
                {phaseCaseLabel(phase.name, phase.case_id)}
              </span>
            ) : null}
          </strong>
          <small className="text-muted">
            {phase.moves.length} {t("home.turnsUnit")}
          </small>
        </button>
        {phase.moves.length > 0 ? (
          <div
            className="order-last flex min-w-0 basis-full flex-wrap gap-1.5 sm:order-none sm:basis-0 sm:flex-1"
            role="group"
            aria-label={compactName}
          >
            {phase.moves.map((move, moveIndex) => {
              const movePosition = phase.start + moveIndex + 1;
              return (
                <MoveChip
                  key={`${phase.name}-${movePosition}-${move}`}
                  state={moveStateAt(movePosition, cursor)}
                  onClick={() => onSelectMove(movePosition)}
                >
                  {move}
                </MoveChip>
              );
            })}
          </div>
        ) : (
          <span className="hidden flex-1 sm:block" />
        )}
        <div className="ml-auto flex shrink-0 items-center gap-2 sm:ml-0">
          <span
            className={
              invariantOK ? "text-lg text-success" : "text-lg text-danger"
            }
            title={studyNote}
            role="img"
            aria-label={invariantOK ? "OK" : "!"}
          >
            {invariantOK ? <CheckCircleFill /> : "!"}
          </span>
          <a
            href={lessonUrl}
            target="_blank"
            rel="noreferrer"
            className="grid h-8 w-8 place-items-center rounded-full bg-surface text-ink transition hover:bg-surface-3"
            aria-label={t("home.learnMore")}
          >
            <Info className="text-base" />
          </a>
          <IconButton
            label={t("home.copyTurns")}
            icon={<ClipboardCopy className="text-base" />}
            onClick={() => void copyText(notation)}
            className="h-8 w-8 bg-surface text-ink transition hover:bg-surface-3"
          />
        </div>
      </div>
    </article>
  );
}
