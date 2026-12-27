import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/FormControls";
import { useLanguage } from "@/contexts/LanguageContext";
import { solutionSetupRotation } from "@/lib/scrambleOrientation";
import type { CrossColor, SolverResult } from "@/lib/solverRuntime";
import {
  compareUserSolution,
  MAX_USER_SOLUTION_CHARS,
  MAX_USER_SOLUTION_MOVES,
  SOLUTION_MILESTONES,
  type ObservedMilestone,
  type UserSolutionComparison as Comparison,
} from "../lib/userSolutionComparison";

import { MoveFamilyDetails } from "./MoveFamilyDetails";

export function UserSolutionComparison({
  reference,
  initialState,
  crossColor,
}: {
  reference: SolverResult;
  initialState: string;
  crossColor: CrossColor;
}) {
  const { t } = useLanguage();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [checked, setChecked] = useState<{ source: SolverResult; state: string; color: CrossColor; comparison: Comparison } | null>(null);
  const [referenceChanged, setReferenceChanged] = useState(false);
  // Switching engine candidate invalidates the prior measurement; a saved
  // draft can be explicitly checked again against the new selected solution.
  const comparison = checked?.source === reference && checked.state === initialState && checked.color === crossColor
    ? checked.comparison : null;
  useEffect(() => {
    if (checked && !comparison) {
      setChecked(null);
      setReferenceChanged(true);
    }
  }, [checked, comparison]);
  const rotation = solutionSetupRotation(crossColor);
  return (
    <section aria-labelledby={`${id}-heading`} className="flex min-w-0 flex-col gap-3 rounded-card bg-surface p-4 sm:p-6 short:sm:p-3">
      <h2 id={`${id}-heading`} className="mb-0 text-base font-semibold text-ink">{t("solverOwnCompare.title")}</h2>
      <p className="mb-0 text-sm text-muted">{t("solverOwnCompare.hint")}</p>
      <Button variant="soft" className="min-h-11 w-full whitespace-normal leading-normal sm:w-fit" aria-expanded={open} aria-controls={`${id}-form`} onClick={() => setOpen(value => !value)}>
        {t(open ? "solverOwnCompare.close" : "solverOwnCompare.open")}
      </Button>
      <form id={`${id}-form`} hidden={!open} className="min-w-0" onSubmit={event => {
        event.preventDefault();
        setReferenceChanged(false);
        setChecked({ source: reference, state: initialState, color: crossColor, comparison: compareUserSolution(reference, initialState, crossColor, text) });
      }}>
        <p className="mb-2 text-xs text-muted">
          {rotation ? t("solverOwnCompare.rotateFirst", { rotation }) : t("solverOwnCompare.noRotation")}
        </p>
        <label htmlFor={`${id}-moves`} className="mb-1.5 block text-sm font-medium text-ink">{t("solverOwnCompare.moves")}</label>
        <Textarea id={`${id}-moves`} rows={4} className="font-mono" value={text}
          aria-describedby={`${id}-notation`} aria-invalid={comparison?.ok === false || undefined}
          spellCheck={false} autoCapitalize="none" autoCorrect="off" placeholder="R U R' U' …"
          onChange={event => { setText(event.target.value); setChecked(null); setReferenceChanged(false); }}
        />
        <p id={`${id}-notation`} className="mb-2 text-xs text-muted">{t("solverOwnCompare.notation", {
          chars: MAX_USER_SOLUTION_CHARS, moves: MAX_USER_SOLUTION_MOVES,
        })}</p>
        <Button variant="primary" type="submit" className="min-h-11 w-full whitespace-normal leading-normal sm:w-fit">
          {t("solverOwnCompare.check")}
        </Button>
        {(referenceChanged || (checked && !comparison)) ? <p role="status" className="mb-0 mt-3 text-sm text-muted">{t("solverOwnCompare.changed")}</p> : null}
        {comparison?.ok === false ? (
          <p role="alert" className="mb-0 mt-3 text-sm text-danger">{t(`solverOwnCompare.error.${comparison.reason}`)}</p>
        ) : null}
        {comparison?.ok ? <ComparisonMetrics comparison={comparison} /> : null}
      </form>
    </section>
  );
}

function ComparisonMetrics({ comparison }: { comparison: Extract<Comparison, { ok: true }> }) {
  const { t } = useLanguage();
  const measures = [
    { label: t("solverCompare.turns"), a: comparison.reference.turns, b: comparison.submitted.turns },
    { label: t("solverCompare.rotations"), a: comparison.reference.rotations, b: comparison.submitted.rotations },
  ];
  return (
    <div className="mt-3 flex min-w-0 flex-col gap-3" data-testid="user-solution-metrics">
      <p role="status" className="mb-0 text-sm font-semibold text-success">{t("solverOwnCompare.valid")}</p>
      <table className="w-full text-left text-xs tabular-nums text-ink" style={{ tableLayout: "fixed" }} aria-label={t("solverOwnCompare.table")}>
        <thead>
          <tr>
            <th scope="col" className="w-2/5 py-1 pr-1">{t("solverOwnCompare.metric")}</th>
            <th scope="col" className="break-words py-1 pr-1">{t("solverOwnCompare.reference")}</th>
            <th scope="col" className="break-words py-1">{t("solverOwnCompare.yours")}</th>
          </tr>
        </thead>
        <tbody>
          {measures.map(row => (
            <tr key={row.label}><th scope="row" className="py-1 pr-1 font-normal">{row.label}</th><td>{row.a}</td><td>{row.b}</td></tr>
          ))}
        </tbody>
        <tbody>
          <tr><th colSpan={3} scope="rowgroup" className="pt-3 pb-1">{t("solverOwnCompare.milestones")}</th></tr>
          {SOLUTION_MILESTONES.map(name => (
            <tr key={name}>
              <th scope="row" className="py-1 pr-1 font-normal">{t(`solverOwnCompare.milestone.${name}`)}</th>
              <MilestoneCell milestone={comparison.reference.milestones[name]} />
              <MilestoneCell milestone={comparison.submitted.milestones[name]} />
            </tr>
          ))}
        </tbody>
      </table>
      <MoveFamilyDetails entries={[
        { label: t("solverOwnCompare.reference"), profile: comparison.reference.profile },
        { label: t("solverOwnCompare.yours"), profile: comparison.submitted.profile },
      ]} />
      <p className="mb-0 text-xs leading-relaxed text-muted">{t("solverOwnCompare.metricsHint")}</p>
      <p className="mb-0 text-xs leading-relaxed text-muted">{t("solverOwnCompare.lost")}</p>
    </div>
  );
}

function MilestoneCell({ milestone }: { milestone: ObservedMilestone }) {
  const { t } = useLanguage();
  return <td>{milestone.first}{milestone.laterLost ? <><span aria-hidden="true"> *</span><span className="sr-only"> {t("solverOwnCompare.lostMarker")}</span></> : null}</td>;
}
