import { useEffect, useId, useMemo, useRef } from "react";
import { toast } from "sonner";
import { copyText } from "@/lib/copyText";
import { comparisonClipboardText } from "../lib/comparisonClipboard";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import type { CrossColor, F2LSlot, SolverResult } from "@/lib/solverRuntime";
import { alternativeOpening, rankDistinctCandidates, sameSolutionSequence, comparisonMeasures, comparisonDelta, type ComparisonMeasures, verifiedF2lPhaseOrder, verifiedMultiSlotOutcomes } from "../lib/solutionComparison";

import { heldMoveFamilyProfile } from "../lib/moveFamilyProfile";
import { MoveFamilyDetails } from "./MoveFamilyDetails";

type ExtraCandidate = { firstSlot: F2LSlot; secondSlot?: F2LSlot; result: SolverResult };
const NO_EXTRA: readonly ExtraCandidate[] = [];

export function SolutionComparison({
  original,
  crossColor,
  alternative,
  current,
  sameOpening = null,
  canCompareSameOpening = false,
  onCompareSameOpening,
  extraSameOpening = NO_EXTRA,
  canCompareMoreSameOpening = false,
  onCompareMoreSameOpening,
  loading,
  slow,
  error,
  onCompare,
  onCancel,
  onFollow,
}: {
  original: SolverResult;
  crossColor: CrossColor;
  alternative: SolverResult | null;
  current: SolverResult;
  sameOpening?: SolverResult | null;
  canCompareSameOpening?: boolean;
  onCompareSameOpening?: () => void;
  extraSameOpening?: readonly ExtraCandidate[];
  canCompareMoreSameOpening?: boolean;
  onCompareMoreSameOpening?: () => void;
  loading: boolean;
  slow: boolean;
  error: string;
  onCompare: () => void;
  onCancel: () => void;
  onFollow: (result: SolverResult) => void;
}) {
  const { t, language } = useLanguage();
  const titleId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLButtonElement>(null);
  const sameSearchRef = useRef<HTMLButtonElement>(null);
  const moreSearchRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const restoreSearchFocus = useRef<"opening" | "sameOpening" | "more" | null>(null);
  // Search replaces an action with a new control. Keep keyboard focus in the panel
  // only if the user has not deliberately moved it elsewhere during the wait.
  useEffect(() => {
    if (!restoreSearchFocus.current) return;
    const focused = document.activeElement;
    if (focused !== document.body && focused !== searchRef.current && focused !== sameSearchRef.current && focused !== moreSearchRef.current && focused !== cancelRef.current) {
      restoreSearchFocus.current = null;
      return;
    }
    if (loading) cancelRef.current?.focus();
    else {
      // A cancelled or retryable search restores its own control. A
      // completed search that removed its control moves focus to the heading.
      const search = restoreSearchFocus.current === "more" ? moreSearchRef.current : restoreSearchFocus.current === "sameOpening" ? sameSearchRef.current : searchRef.current;
      (search ?? headingRef.current)?.focus();
      restoreSearchFocus.current = null;
    }
  }, [loading, alternative, sameOpening, extraSameOpening]);
  const duplicate = alternative ? sameSolutionSequence(original, alternative) : false;
  // Home only supplies request/phase-verified candidates. Compute relative
  // ranks once per candidate set, not on every playback tick. Keep cards in
  // source order and never switch the active solution based on rank.
  const ranked = useMemo(() => rankDistinctCandidates(original, [alternative, sameOpening, ...extraSameOpening.map(entry => entry.result)]), [original, alternative, sameOpening, extraSameOpening]);
  const rankOf = (candidate: SolverResult) => ranked.length > 1 ? ranked.find(entry => entry.result === candidate)?.rank : undefined;
  const measured = useMemo(() => ({
    original: comparisonMeasures(original, original.initial_state, crossColor),
    alternative: alternative ? comparisonMeasures(alternative, original.initial_state, crossColor) : null,
    sameOpening: sameOpening ? comparisonMeasures(sameOpening, original.initial_state, crossColor) : null,
    extra: extraSameOpening.map(entry => comparisonMeasures(entry.result, original.initial_state, crossColor)),
  }), [original, alternative, sameOpening, extraSameOpening, crossColor]);
  // Candidate identities/hold change only on solve or selection, not playback ticks.
  const phaseDetails = useMemo(() => {
    const describe = (result: SolverResult) => {
      const f2lOrder = verifiedF2lPhaseOrder(result, original.initial_state, crossColor);
      // Reuse checked boundaries rather than replay twice in the normal case.
      const multiSlot = f2lOrder
        ? f2lOrder.phases.filter(phase => phase.gained.length >= 2).map(phase => ({ phase: `f2l_${phase.target}`, gained: phase.gained }))
        : verifiedMultiSlotOutcomes(result, original.initial_state, crossColor);
      return { f2lOrder, multiSlot };
    };
    return {
      original: describe(original),
      alternative: alternative ? describe(alternative) : null,
      sameOpening: sameOpening ? describe(sameOpening) : null,
      extra: extraSameOpening.map(entry => describe(entry.result)),
    };
  }, [original, alternative, sameOpening, extraSameOpening, crossColor]);
  return (
    <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-3 rounded-card bg-surface p-4 sm:p-6 short:sm:p-3">
      <h2 id={titleId} ref={headingRef} tabIndex={-1} className="mb-0 text-base font-semibold text-ink">{t("solverCompare.title")}</h2>
      <p className="mb-0 text-sm text-muted">{t("solverCompare.hint")}</p>
      <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 short:sm:grid-cols-1">
        <Candidate
          label={t("solverCompare.original")}
          result={original}
          measures={measured.original}
          active={current === original}
          rank={rankOf(original)}
          rankCount={ranked.length}
          follow={(!duplicate && alternative) || sameOpening || extraSameOpening.length ? () => { if (current !== original) onFollow(original); } : undefined}
        />
        {alternative ? (
          <Candidate
            label={t("solverCompare.alternative")}
            result={alternative}
            measures={measured.alternative!}
            delta={rankOf(alternative) !== undefined ? comparisonDelta(measured.original, measured.alternative!) : undefined}
            active={!duplicate && current === alternative}
            rank={rankOf(alternative)}
            rankCount={ranked.length}
            duplicate={duplicate}
            follow={!duplicate ? () => { if (current !== alternative) onFollow(alternative); } : undefined}
          />
        ) : null}
        {sameOpening ? (
          <Candidate label={t("solverCompare.sameOpening")} result={sameOpening} measures={measured.sameOpening!}
            delta={rankOf(sameOpening) !== undefined ? comparisonDelta(measured.original, measured.sameOpening!) : undefined} active={current === sameOpening}
            rank={rankOf(sameOpening)} rankCount={ranked.length}
            follow={() => { if (current !== sameOpening) onFollow(sameOpening); }} />
        ) : null}
        {extraSameOpening.map(({ firstSlot, secondSlot, result }, index) => (
          <Candidate
            key={secondSlot ? `${firstSlot}-${secondSlot}` : firstSlot}
            label={t("solverCompare.moreCandidate", { slot: secondSlot ? `${firstSlot} → ${secondSlot}` : firstSlot })}
            result={result}
            measures={measured.extra[index]!}
            delta={rankOf(result) !== undefined ? comparisonDelta(measured.original, measured.extra[index]!) : undefined}
            active={current === result}
            rank={rankOf(result)}
            rankCount={ranked.length}
            follow={() => { if (current !== result) onFollow(result); }}
          />
        ))}
      </div>
      <MoveFamilyDetails entries={[
        { label: t("solverCompare.original"), profile: heldMoveFamilyProfile(original, crossColor), ...phaseDetails.original },
        ...(alternative ? [{ label: t("solverCompare.alternative"), profile: heldMoveFamilyProfile(alternative, crossColor), ...phaseDetails.alternative! }] : []),
        ...(sameOpening ? [{ label: t("solverCompare.sameOpening"), profile: heldMoveFamilyProfile(sameOpening, crossColor), ...phaseDetails.sameOpening! }] : []),
        ...extraSameOpening.map(({ firstSlot, secondSlot, result }, index) => ({
          label: t("solverCompare.moreCandidate", { slot: secondSlot ? `${firstSlot} → ${secondSlot}` : firstSlot }),
          profile: heldMoveFamilyProfile(result, crossColor), ...phaseDetails.extra[index]!,
        })),
      ]} />
      <p role="status" aria-live="polite" className={alternative || sameOpening || extraSameOpening.length || loading ? "mb-0 text-sm text-muted" : "sr-only"}>
        {loading ? t(slow ? "otherPuzzles.solvingLong" : "solverCompare.searching")
          : sameOpening || extraSameOpening.length || (alternative && !duplicate) ? t("solverCompare.ready")
          : alternative ? t("solverCompare.identical") : ""}
      </p>
      {loading || !alternative || canCompareSameOpening || canCompareMoreSameOpening ? (
        <div className="flex flex-wrap items-center gap-2">
          {loading ? (
            <Button ref={cancelRef} variant="soft" className="min-h-11 whitespace-normal leading-normal" onClick={onCancel}>{t("home.cancelSolver")}</Button>
          ) : <>
            {!alternative ? <Button ref={searchRef} variant="soft" className="min-h-11 w-full whitespace-normal leading-normal sm:w-auto" onClick={event => {
              restoreSearchFocus.current = document.activeElement === event.currentTarget ? "opening" : null;
              onCompare();
            }}>{t("solverCompare.search", { opening: alternativeOpening(original).toUpperCase() })}</Button> : null}
            {canCompareSameOpening ? <Button ref={sameSearchRef} variant="soft" className="min-h-11 w-full whitespace-normal leading-normal sm:w-auto" onClick={event => {
              restoreSearchFocus.current = document.activeElement === event.currentTarget ? "sameOpening" : null;
              onCompareSameOpening?.();
            }}>{t("solverCompare.sameOpeningSearch")}</Button> : null}
            {canCompareMoreSameOpening ? <Button ref={moreSearchRef} variant="soft" className="min-h-11 w-full whitespace-normal leading-normal sm:w-auto" onClick={event => {
              restoreSearchFocus.current = document.activeElement === event.currentTarget ? "more" : null;
              onCompareMoreSameOpening?.();
            }}>{t("solverCompare.moreSearch")}</Button> : null}
          </>}
        </div>
      ) : null}
      {error ? <p role="alert" className="mb-0 text-sm text-danger">{error}</p> : null}
      {ranked.length > 1 ? <p className="mb-0 text-xs leading-relaxed text-muted">{t("solverCompare.rankHint")} {t("solverCompare.deltaHint")}</p> : null}
      <p className="mb-0 text-xs leading-relaxed text-muted">{t("solverCompare.metricsHint")} {t("solverCompare.f2lHint")}</p>
      {ranked.length > 1 ? (
        <Button type="button" variant="soft" className="min-h-11 whitespace-normal leading-normal sm:w-fit" onClick={async () => {
          const report = comparisonClipboardText([
            { label: t("solverCompare.original"), result: original },
            { label: t("solverCompare.alternative"), result: alternative },
            { label: t("solverCompare.sameOpening"), result: sameOpening },
            ...extraSameOpening.map(({ firstSlot, secondSlot, result }) => ({ label: t("solverCompare.moreCandidate", { slot: secondSlot ? `${firstSlot} → ${secondSlot}` : firstSlot }), result })),
          ], crossColor, language);
          if (!report) { toast.error(t("solverCompare.copyComparisonUnavailable")); return; }
          if (await copyText(report)) toast.success(t("solverCompare.copyComparisonDone"));
          else toast.error(t("home.solutionCopyFailed"));
        }}>{t("solverCompare.copyComparison")}</Button>
      ) : null}
      {(sameOpening || extraSameOpening.length || (alternative && !duplicate)) ? <p className="mb-0 text-xs text-muted">{t("solverCompare.sharing")}</p> : null}
    </section>
  );
}

const signedCount = (value: number) => value === 0 ? "0" : value > 0 ? `+${value}` : `−${Math.abs(value)}`;

function Candidate({
  label,
  result,
  measures,
  delta,
  active,
  rank,
  rankCount,
  duplicate = false,
  follow,
}: {
  label: string;
  result: SolverResult;
  measures: ComparisonMeasures;
  delta?: ReturnType<typeof comparisonDelta>;
  active: boolean;
  rank?: number;
  rankCount: number;
  duplicate?: boolean;
  follow?: () => void;
}) {
  const { t } = useLanguage();
  const metrics = measures;
  const f2lMeasures = measures.f2l;
  return (
    <article aria-current={active ? "true" : undefined} className="flex min-w-0 flex-col gap-2 rounded-panel bg-surface-2 p-3">
      <h3 className="mb-0 text-sm font-semibold text-ink">{label}</h3>
      <p className="mb-0 break-words text-xs text-muted">
        {t("solverCompare.requestedAchieved", {
          requested: result.opening.requested.toUpperCase(),
          achieved: result.opening.achieved.toUpperCase(),
        })}
        {result.opening.did_fallback ? ` · ${t("home.autoFallback")}` : ""}
      </p>
      <dl className="m-0 grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1 text-sm tabular-nums text-ink">
        <dt>{t("solverCompare.turns")}</dt><dd className="m-0 font-semibold">{metrics.turns}</dd>
        <dt>{t("solverCompare.openingTurns")}</dt><dd className="m-0">{metrics.openingTurns}</dd>
        <dt>{t("solverCompare.rotations")}</dt><dd className="m-0">{metrics.rotations}</dd>
        {f2lMeasures ? <>
          <dt>{t("solverCompare.throughF2l")}</dt><dd className="m-0">{f2lMeasures.throughF2l}</dd>
          <dt>{t("solverCompare.afterF2l")}</dt><dd className="m-0">{f2lMeasures.afterF2l}</dd>
        </> : null}
      </dl>
      {delta ? <p className="mb-0 break-words text-xs leading-relaxed text-muted">
        {t("solverCompare.delta", { turns: signedCount(delta.turns), rotations: signedCount(delta.rotations) })}
        {delta.f2l ? <> · {t("solverCompare.deltaF2l", { through: signedCount(delta.f2l.throughF2l), after: signedCount(delta.f2l.afterF2l) })}</> : null}
      </p> : null}
      {rank !== undefined ? <>
        <p className="mb-0 text-xs font-semibold text-ink">{t("solverCompare.rank", { rank, count: rankCount })}</p>
        <p className="mb-0 text-xs text-muted">{t("solverCompare.rankBy")}</p>
      </> : null}
      {duplicate ? <p className="mb-0 text-xs text-muted">{t("solverCompare.duplicateRank")}</p> : null}
      {active ? <p className="mb-0 text-xs font-semibold text-primary">{t("solverCompare.following")}</p> : null}
      {follow ? (
        <Button variant={active ? "selected" : "soft"} aria-pressed={active} className="mt-auto min-h-11 whitespace-normal leading-normal" onClick={follow}>
          {t("solverCompare.follow", { candidate: label })}
        </Button>
      ) : null}
    </article>
  );
}
