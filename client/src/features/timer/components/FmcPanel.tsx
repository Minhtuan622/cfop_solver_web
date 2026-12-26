import { ErrorNote } from "@/components/ui/ErrorNote";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Cube3DGuide } from "@/components/common/Cube3DGuide";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Textarea } from "@/components/ui/FormControls";
import { StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { isSolvedAnyOrientation } from "@/lib/fastCube";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import {
  assembleFmcSolution,
  countObtm,
  emptyFmcAttempt,
  fmcMean,
  fmcRemainingMs,
  fmcResults,
  fmcStateAfter,
  formatFmcClock,
  FMC_MOVE_LIMIT,
  FMC_TIME_LIMIT_MS,
  FMC_WARNING_MS,
  parseFmcNotes,
  readFmcAttempt,
  readFmcMo3,
  validateFmcSolution,
  writeFmcAttempt,
  writeFmcMo3,
  type FmcAttempt,
  type FmcMo3State,
  type FmcValidation,
} from "../lib/fmc";

export type FmcSubmission = {
  scramble: string;
  /** Số nước OBTM; null khi DNF. */
  moves: number | null;
  solution: string;
  notes: string;
  timeUsedMs: number;
};

type Outcome = FmcSubmission & { validation: FmcValidation };

export function FmcPanel({
  scramble,
  loading,
  entries,
  onSubmit,
  onNextScramble,
}: {
  scramble: string;
  loading: boolean;
  entries: readonly SolveHistoryEntry[];
  onSubmit: (submission: FmcSubmission) => void | boolean;
  onNextScramble: () => void;
}) {
  const { t } = useLanguage();
  const [attempt, setAttempt] = useState<FmcAttempt | null>(() => readFmcAttempt());
  const [mo3, setMo3] = useState<FmcMo3State>(() => readFmcMo3());
  const [unlimited, setUnlimited] = useState(false);
  const [confirmingAbandon, setConfirmingAbandon] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // `scramble` ghi lời giải máy thuộc lượt nào, để kết quả trả về muộn không hiện sang lượt sau.
  const [machine, setMachine] = useState<{ status: "idle" | "loading" | "failed" | "done"; scramble?: string; solution?: string; moves?: number }>({ status: "idle" });
  const machineFor = useRef<string | null>(null);
  const warned = useRef(false);

  useEffect(() => {
    if (!attempt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [attempt]);

  const remaining = attempt ? fmcRemainingMs(attempt, now) : FMC_TIME_LIMIT_MS;
  const timeUp = Boolean(attempt) && !attempt!.unlimited && remaining <= 0;
  useEffect(() => {
    if (attempt && !attempt.unlimited && remaining > 0 && remaining <= FMC_WARNING_MS && !warned.current) {
      warned.current = true;
      toast.warning(t("timer.fmc.warning"));
    }
  }, [attempt, remaining, t]);

  const notes = attempt?.notes ?? "";
  const parse = useMemo(() => parseFmcNotes(notes), [notes]);
  const solution = useMemo(() => assembleFmcSolution(parse), [parse]);
  const liveMoves = countObtm(solution);
  const liveState = useMemo(() => (attempt ? fmcStateAfter(attempt.scramble, solution) : null), [attempt, solution]);
  const liveSolved = liveState ? isSolvedAnyOrientation(liveState) : false;

  const stats = useMemo(() => {
    const results = fmcResults(entries);
    return { count: results.length, best: results.length ? Math.min(...results) : null, mean: results.length ? Math.round((results.reduce((sum, value) => sum + value, 0) / results.length) * 100) / 100 : null, recent: results.slice(0, 12).reverse() };
  }, [entries]);

  const update = (next: FmcAttempt | null) => {
    setAttempt(next);
    writeFmcAttempt(next);
  };

  const start = () => {
    if (!scramble.trim() || loading) return;
    warned.current = false;
    setOutcome(null);
    resetMachine();
    const fresh = { ...emptyFmcAttempt(scramble), unlimited, mo3: mo3.enabled, mo3Results: mo3.results };
    setNow(fresh.startedAt);
    update(fresh);
  };

  /** Ghi một kết quả vào Mo3 đang chơi; Mo3 đã đủ ba lượt thì bắt đầu bộ mới. */
  const recordMo3 = (moves: number | null) => {
    if (!mo3.enabled) return;
    const results = mo3.results.length >= 3 ? [] : mo3.results;
    const nextMo3 = { enabled: true, results: [...results, moves] };
    setMo3(nextMo3);
    writeFmcMo3(nextMo3);
  };

  const submit = () => {
    if (!attempt || parse.errors.length) return;
    const validation = validateFmcSolution(attempt.scramble, solution);
    const timeUsedMs = attempt.unlimited ? Date.now() - attempt.startedAt : Math.min(FMC_TIME_LIMIT_MS, Date.now() - attempt.startedAt);
    const moves = validation.status === "ok" ? validation.moves : null;
    if (validation.status === "empty") {
      toast.error(t("timer.fmc.status.empty"));
      return;
    }
    const submission: FmcSubmission = { scramble: attempt.scramble, moves, solution: solution.join(" "), notes: attempt.notes, timeUsedMs };
    if (onSubmit(submission) === false) return;
    recordMo3(moves);
    setOutcome({ ...submission, validation });
    update(null);
  };

  const abandon = () => {
    setConfirmingAbandon(false);
    // Theo luật, bỏ ngang một lượt trong Mo3 là DNF, nên cả Mo3 thành DNF.
    recordMo3(null);
    update(null);
    setOutcome(null);
  };

  const askMachine = async () => {
    if (!outcome) return;
    const asked = outcome.scramble;
    machineFor.current = asked;
    setMachine({ status: "loading", scramble: asked });
    try {
      const { solveOtherPuzzle } = await import("@/features/puzzle-solver/lib/puzzleSolve");
      const result = await solveOtherPuzzle("333fm", asked);
      if (machineFor.current !== asked) return;
      setMachine({ status: "done", scramble: asked, solution: result.solution, moves: countObtm(result.solution.split(/\s+/).filter(Boolean)) });
    } catch {
      if (machineFor.current === asked) setMachine({ status: "failed", scramble: asked });
    }
  };

  const resetMachine = () => {
    machineFor.current = null;
    setMachine({ status: "idle" });
  };

  const next = () => {
    setOutcome(null);
    resetMachine();
    if (mo3.enabled && mo3.results.length >= 3) {
      const reset = { enabled: true, results: [] };
      setMo3(reset);
      writeFmcMo3(reset);
    }
    onNextScramble();
  };

  const toggleMo3 = (enabled: boolean) => {
    const state = { enabled, results: [] };
    setMo3(state);
    writeFmcMo3(state);
  };

  const mo3Line = () => {
    if (!mo3.enabled) return null;
    if (mo3.results.length >= 3) {
      const mean = fmcMean(mo3.results);
      return mean === null ? t("timer.fmc.mo3Dnf") : t("timer.fmc.mo3Result", { mean: mean.toFixed(2) });
    }
    return t("timer.fmc.mo3Progress", { done: mo3.results.length });
  };

  const errorText = (error: (typeof parse.errors)[number]) =>
    t(`timer.fmc.error.${error.kind}`, { line: error.line, token: "token" in error ? error.token : "" });

  const statsBlock = (
    <div className="mt-4" aria-label={t("timer.fmc.stats")}>
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted">
        <span>{t("timer.fmc.statsAttempts", { count: stats.count })}</span>
        {stats.best !== null ? <span>{t("timer.fmc.statsBest", { count: stats.best })}</span> : null}
        {stats.mean !== null ? <span>{t("timer.fmc.statsMean", { count: stats.mean })}</span> : null}
        {mo3Line() ? <span>{mo3Line()}</span> : null}
      </div>
      {stats.recent.length > 1 ? (
        <div role="img" aria-label={t("timer.fmc.chart")} className="mt-3 flex h-20 items-end gap-1">
          {stats.recent.map((value, index) => {
            const max = Math.max(...stats.recent);
            return (
              <span key={index} title={String(value)} className="flex flex-1 flex-col items-center justify-end gap-0.5">
                <span className="text-[10px] leading-none text-muted">{value}</span>
                <span className="w-full rounded-t-sm bg-primary" style={{ height: `${Math.max(6, (value / max) * 100)}%` }} />
              </span>
            );
          })}
        </div>
      ) : null}
    </div>
  );

  // ---------------------------------------------------------------- Kết quả
  if (outcome && !attempt) {
    const ok = outcome.validation.status === "ok";
    const message = t(`timer.fmc.status.${outcome.validation.status}`, { count: outcome.validation.moves });
    return (
      <section className="rounded-card bg-surface p-4 sm:p-6" aria-label={t("timer.fmc.resultTitle")}>
        <h3 className="text-base font-semibold text-ink">{t("timer.fmc.resultTitle")}</h3>
        <div className="mt-3">
          <StatusFeedback tone={ok ? "success" : "danger"} title={ok ? t("timer.fmc.moveCount", { count: outcome.validation.moves }) : "DNF"}>
            <span className="block">{message}</span>
            <span className="block">{t("timer.fmc.timeUsed", { time: formatFmcClock(outcome.timeUsedMs) })}</span>
          </StatusFeedback>
        </div>
        {outcome.solution ? <p className="mt-3 break-words font-mono text-sm text-ink" aria-label={t("timer.fmc.finalSolution")}>{outcome.solution}</p> : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="secondary" size="sm" disabled={machine.status === "loading"} onClick={() => void askMachine()}>
            {machine.status === "loading" ? t("timer.fmc.machineLoading") : t("timer.fmc.machine")}
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={next}>{t("timer.fmc.next")}</Button>
        </div>
        {machine.status === "failed" && machine.scramble === outcome.scramble ? <ErrorNote className="mt-2">{t("timer.fmc.machineFailed")}</ErrorNote> : null}
        {machine.status === "done" && machine.scramble === outcome.scramble && machine.solution ? (
          <div className="mt-3 text-sm">
            <p className="font-medium text-ink">{t("timer.fmc.machineResult", { count: machine.moves ?? 0 })}</p>
            <p className="mt-1 break-words font-mono text-ink">{machine.solution}</p>
            {ok && machine.moves !== undefined ? <p className="mt-1 text-muted">{t("timer.fmc.machineDiff", { diff: outcome.validation.moves - machine.moves })}</p> : null}
          </div>
        ) : null}
        {statsBlock}
      </section>
    );
  }

  // ---------------------------------------------------------------- Chưa bắt đầu
  if (!attempt) {
    return (
      <section className="rounded-card bg-surface p-4 sm:p-6" aria-label={t("timer.fmc.title")}>
        <h3 className="text-base font-semibold text-ink">{t("timer.fmc.title")}</h3>
        <p className="mt-1 text-sm text-muted">{t("timer.fmc.intro")}</p>
        <div className="mt-4 space-y-2">
          <div><Checkbox checked={unlimited} onChange={setUnlimited} label={t("timer.fmc.unlimited")} /></div>
          <div><Checkbox checked={mo3.enabled} onChange={toggleMo3} label={t("timer.fmc.mo3")} /></div>
        </div>
        <div className="mt-4">
          <Button type="button" variant="primary" disabled={loading || !scramble.trim()} onClick={start}>{t("timer.fmc.start")}</Button>
        </div>
        {statsBlock}
      </section>
    );
  }

  // ---------------------------------------------------------------- Đang làm
  return (
    <section className="rounded-card bg-surface p-4 sm:p-6" aria-label={t("timer.fmc.title")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{t("timer.fmc.scramble")}</p>
          <p className="mt-1 break-words font-mono text-base font-semibold text-ink" data-testid="fmc-scramble">{attempt.scramble}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted">{t("timer.fmc.remaining")}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-ink" role="timer" aria-live="off">
            {attempt.unlimited ? t("timer.fmc.noLimit") : formatFmcClock(remaining)}
          </p>
        </div>
      </div>
      {mo3Line() ? <p className="mt-1 text-sm text-muted">{mo3Line()}</p> : null}

      {!attempt.unlimited && remaining > 0 && remaining <= FMC_WARNING_MS ? (
        <div className="mt-3"><StatusFeedback tone="warning">{t("timer.fmc.warning")}</StatusFeedback></div>
      ) : null}
      {timeUp ? <div className="mt-3"><StatusFeedback tone="danger">{t("timer.fmc.timeUp")}</StatusFeedback></div> : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div>
          <label htmlFor="fmc-notes" className="mb-1.5 block text-sm font-medium text-ink">{t("timer.fmc.notes")}</label>
          <Textarea
            id="fmc-notes"
            rows={10}
            value={attempt.notes}
            readOnly={timeUp}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            className="font-mono"
            placeholder={t("timer.fmc.notesPlaceholder")}
            onChange={event => update({ ...attempt, notes: event.target.value.slice(0, 20_000) })}
          />
          <p className="mt-1 text-xs text-muted">{t("timer.fmc.notesHint")}</p>
          {parse.errors.length ? (
            <ul role="alert" className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-danger">
              {parse.errors.slice(0, 5).map((error, index) => <li key={index}>{errorText(error)}</li>)}
            </ul>
          ) : null}
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">{t("timer.fmc.cubeTitle")}</p>
          {liveState ? (
            <Cube3DGuide whiteTop state={liveState} step={solution.length} transition="idle" surface="light" initialOrbit={0.55} initialPitch={0.3} stageHeight={220} />
          ) : null}
          <p className="mt-2 text-sm text-ink" aria-live="polite">
            {t("timer.fmc.liveCount", { count: liveMoves })} · {liveSolved ? t("timer.fmc.liveSolved") : t("timer.fmc.liveUnsolved")}
            {liveMoves > FMC_MOVE_LIMIT ? ` · ${t("timer.fmc.status.tooLong", { count: liveMoves })}` : ""}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <p className="text-sm font-medium text-ink">{t("timer.fmc.finalSolution")}</p>
        <p className="mt-1 break-words font-mono text-sm text-ink" data-testid="fmc-final">{solution.length ? solution.join(" ") : t("timer.fmc.finalEmpty")}</p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant="primary" disabled={parse.errors.length > 0} onClick={submit}>{t("timer.fmc.submit")}</Button>
        <Button type="button" variant="danger" onClick={() => setConfirmingAbandon(true)}>{t("timer.fmc.abandon")}</Button>
      </div>
      <ConfirmDialog
        open={confirmingAbandon}
        title={t("timer.fmc.abandon")}
        description={t(mo3.enabled ? "timer.fmc.confirmAbandonMo3" : "timer.fmc.confirmAbandon")}
        confirmLabel={t("timer.fmc.abandon")}
        tone="danger"
        onConfirm={abandon}
        onClose={() => setConfirmingAbandon(false)}
      />
      {parse.errors.length ? <p className="mt-2 text-sm text-muted">{t("timer.fmc.errorsBlock")}</p> : null}
      {statsBlock}
    </section>
  );
}
