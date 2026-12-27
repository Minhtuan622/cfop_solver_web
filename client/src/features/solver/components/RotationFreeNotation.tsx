import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { copyText } from "@/lib/copyText";
import { useLanguage } from "@/contexts/LanguageContext";
import type { CrossColor, SolverResult } from "@/lib/solverRuntime";
import { rotationFreeSolution } from "../lib/rotationFreeNotation";

export function RotationFreeNotation({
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
  const [checked, setChecked] = useState<{
    source: SolverResult;
    state: string;
    color: CrossColor;
    result: ReturnType<typeof rotationFreeSolution>;
  } | null>(null);
  const result = checked?.source === reference && checked.state === initialState && checked.color === crossColor
    ? checked.result : null;
  useEffect(() => {
    if (checked && !result) setChecked(null);
  }, [checked, result]);

  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3 rounded-card bg-surface p-4 sm:p-6 short:sm:p-3">
      <h2 id={id} className="mb-0 text-base font-semibold text-ink">{t("solverRotation.title")}</h2>
      <p className="mb-0 text-sm text-muted">{t("solverRotation.hint")}</p>
      <Button variant="soft" className="min-h-11 w-full whitespace-normal leading-normal sm:w-fit" onClick={() => {
        setChecked({ source: reference, state: initialState, color: crossColor, result: rotationFreeSolution(reference, initialState, crossColor) });
      }}>
        {t("solverRotation.check")}
      </Button>
      {result?.ok === false ? <p role="alert" className="mb-0 text-sm text-danger">{t(`solverRotation.error.${result.reason}`)}</p> : null}
      {result?.ok && result.originalRotations === 0 ? (
        <p role="status" className="mb-0 text-sm text-muted">{t("solverRotation.already")}</p>
      ) : null}
      {result?.ok && result.originalRotations > 0 ? (
        <div className="flex min-w-0 flex-col gap-3 rounded-panel bg-surface-2 p-3" data-testid="rotation-free-notation">
          <p role="status" className="mb-0 text-sm font-semibold text-success">{t("solverRotation.verified")}</p>
          <dl className="m-0 grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1 text-sm tabular-nums text-ink">
            <dt>{t("solverRotation.turns")}</dt>
            <dd className="m-0">{result.originalTurns} → {result.moves.length}</dd>
            <dt>{t("solverRotation.rotations")}</dt>
            <dd className="m-0">{result.originalRotations} → 0</dd>
          </dl>
          <p data-testid="rotation-free-moves" className="mb-0 break-words font-mono text-sm font-semibold leading-relaxed text-ink">{result.moves.join(" ") || "—"}</p>
          <p className="mb-0 text-xs text-muted">
            {result.residualRotation ? t("solverRotation.residual", { rotation: result.residualRotation }) : t("solverRotation.sameHold")}
          </p>
          {result.moves.length ? (
            <Button variant="soft" className="min-h-11 whitespace-normal leading-normal" onClick={async () => {
              if (await copyText(result.moves.join(" "))) toast.success(t("solverRotation.copied"));
              else toast.error(t("home.solutionCopyFailed"));
            }}>
              {t("solverRotation.copy")}
            </Button>
          ) : null}
        </div>
      ) : null}
      <p className="mb-0 text-xs leading-relaxed text-muted">{t("solverRotation.limit")}</p>
    </section>
  );
}
