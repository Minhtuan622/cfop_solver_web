import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatNumber, localeOf } from "@/lib/locale";
import { formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { CoachCrossCycleCard } from "./CoachCrossCycle";
import { generateTimerScramble } from "@/lib/timerEvents";
import {
  clearCrossPractice,
  crossPracticeKey,
  CROSS_PRACTICE_LIMIT,
  CROSS_PRACTICE_MAX_MS,
  CROSS_PRACTICE_MIN_MEDIAN,
  readCrossPractice,
  saveCrossPractice,
  summarizeCrossPractice,
  type CrossPracticeAttempt,
} from "../lib/coachCrossPractice";

const actionClass = "!min-h-[48px] !whitespace-normal !transition-none";
type Stage = "closed" | "loading" | "ready" | "running" | "review" | "saved" | "error";

export function CoachCrossPractice({ storageKey, historyEntries, sessions }: { storageKey: string; historyEntries: readonly SolveHistoryEntry[]; sessions: readonly SolveSession[] }) {
  const { t, language } = useLanguage();
  const [entries, setEntries] = useState(() => readCrossPractice(storageKey));
  const [stage, setStage] = useState<Stage>("closed");
  const [scramble, setScramble] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [notice, setNotice] = useState<"cancelled" | "saveFailed" | "clearFailed" | "invalid" | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const active = useRef<{ started: number; startedAt: number; id: string } | null>(null);
  const pending = useRef<Omit<CrossPracticeAttempt, "outcome"> | null>(null);
  const version = useRef(0);
  const ownerMatches = () => storageKey === crossPracticeKey();

  const cancel = (close = false) => {
    version.current += 1;
    active.current = null;
    pending.current = null;
    setElapsed(0);
    setStage("closed");
    setNotice(close ? null : "cancelled");
    setScramble("");
    setConfirmReset(false);
  };

  useEffect(() => {
    const refresh = () => {
      if (!ownerMatches()) {
        cancel(true);
        setEntries([]);
        return;
      }
      setEntries(readCrossPractice(storageKey));
    };
    const hidden = () => {
      if (document.hidden && active.current) cancel();
    };
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      version.current += 1;
      active.current = null;
      pending.current = null;
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [storageKey]);

  useEffect(() => {
    if (stage !== "running") return;
    const timer = window.setInterval(() => {
      const start = active.current;
      if (!start) return;
      if (!ownerMatches() || document.hidden) { cancel(true); return; }
      const ms = Math.round(performance.now() - start.started);
      if (ms > CROSS_PRACTICE_MAX_MS) { cancel(); setNotice("invalid"); return; }
      setElapsed(ms);
    }, 50);
    return () => window.clearInterval(timer);
  }, [stage, storageKey]);

  async function next() {
    if (!ownerMatches() || active.current || pending.current) return;
    const request = ++version.current;
    setScramble("");
    setElapsed(0);
    setNotice(null);
    setConfirmReset(false);
    setStage("loading");
    try {
      const value = await generateTimerScramble("333");
      if (request !== version.current || !ownerMatches()) return;
      if (!value.trim()) throw new Error("empty scramble");
      setScramble(value);
      setStage("ready");
    } catch {
      if (request === version.current && ownerMatches()) setStage("error");
    }
  }

  function startOrStop() {
    if (!ownerMatches() || document.hidden) return;
    if (active.current) {
      const attempt = active.current;
      active.current = null;
      const ms = Math.round(performance.now() - attempt.started);
      if (ms <= 0 || ms > CROSS_PRACTICE_MAX_MS) { cancel(); setNotice("invalid"); return; }
      pending.current = { id: attempt.id, createdAt: Date.now(), startedAt: attempt.startedAt, elapsedMs: ms };
      setElapsed(ms);
      setStage("review");
    } else if (stage === "ready" && scramble && !pending.current) {
      try {
        active.current = { started: performance.now(), startedAt: Date.now(), id: crypto.randomUUID() };
        setNotice(null);
        setElapsed(0);
        setStage("running");
      } catch {
        setNotice("invalid");
      }
    }
  }

  function save(outcome: CrossPracticeAttempt["outcome"]) {
    if (!ownerMatches() || !pending.current) return;
    const saved = saveCrossPractice(storageKey, { ...pending.current, outcome });
    if (!saved) { setNotice("saveFailed"); return; }
    pending.current = null;
    setEntries(saved);
    setNotice(null);
    setStage("saved");
  }

  function reset() {
    if (!ownerMatches() || active.current || pending.current) return;
    if (!clearCrossPractice(storageKey)) { setNotice("clearFailed"); return; }
    setConfirmReset(false);
    setEntries([]);
    setNotice(null);
  }

  const summary = summarizeCrossPractice(entries);
  const count = (n: number) => formatNumber(n, localeOf(language));
  return (
    <section aria-label={t("coach.crossPractice.title")} className="flex min-w-0 flex-col gap-3 rounded-panel bg-surface-2 p-3 sm:p-4">
      <h3 className="m-0 text-base font-semibold text-ink">{t("coach.crossPractice.title")}</h3>
      <p className="m-0 text-sm leading-relaxed text-muted">{t("coach.crossPractice.intro")}</p>
      <p className="m-0 text-sm text-muted" role="status">{t("coach.crossPractice.counts", {
        total: count(summary.attempts), correct: count(summary.correct), dnf: count(summary.dnf),
      })}</p>
      <p className="m-0 text-sm text-muted">{summary.medianMs === null
        ? t("coach.crossPractice.medianLow", { count: count(CROSS_PRACTICE_MIN_MEDIAN) })
        : t("coach.crossPractice.median", { time: formatSolveTime(summary.medianMs) })}</p>
      {stage === "closed" ? (
        <Button className={`${actionClass} self-start`} variant="primary" onClick={() => void next()}>{t("coach.crossPractice.open")}</Button>
      ) : (
        <>
          {stage === "loading" ? <p role="status" className="m-0 text-sm text-muted">{t("coach.crossPractice.loading")}</p> : null}
          {stage === "error" ? <p role="status" className="m-0 text-sm text-muted">{t("coach.crossPractice.scrambleFailed")}</p> : null}
          {scramble && <p data-testid="coach-cross-scramble" className="m-0 break-words text-base font-semibold leading-relaxed text-ink">{scramble}</p>}
          {scramble && <output aria-label={t("coach.crossPractice.elapsed")} aria-live="off" className="text-center text-3xl font-bold tabular-nums text-ink">{formatSolveTime(elapsed)}</output>}
          {stage === "ready" || stage === "running" ? (
            <Button variant="primary" className={actionClass} onClick={startOrStop}>{t(stage === "ready" ? "coach.crossPractice.start" : "coach.crossPractice.stop")}</Button>
          ) : null}
          {stage === "review" ? (
            <>
              <p className="m-0 text-sm text-ink" role="status">{t("coach.crossPractice.check")}</p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="primary" className={actionClass} onClick={() => save("correct")}>{t("coach.crossPractice.correct")}</Button>
                <Button variant="soft" className={actionClass} onClick={() => save("DNF")}>{t("coach.crossPractice.dnf")}</Button>
              </div>
            </>
          ) : null}
          {stage === "saved" ? <p role="status" className="m-0 text-sm text-muted">{t("coach.crossPractice.saved")}</p> : null}
          <div className="flex flex-wrap gap-2">
            {stage === "ready" || stage === "saved" || stage === "error" ? <Button variant="soft" className={actionClass} onClick={() => void next()}>{t("coach.crossPractice.next")}</Button> : null}
            {stage === "running" || stage === "review" ? <Button variant="soft" className={actionClass} onClick={() => cancel()}>{t("coach.crossPractice.cancel")}</Button> : null}
            <Button variant="soft" className={actionClass} onClick={() => cancel(true)}>{t("coach.crossPractice.close")}</Button>
          </div>
        </>
      )}
      {notice && <p role="status" className="m-0 text-sm text-muted">{t(`coach.crossPractice.${notice}`)}</p>}
      {stage !== "running" && stage !== "review" && entries.length > 0 && (
        confirmReset ? <div className="flex flex-wrap items-center gap-2">
          <p className="m-0 w-full text-sm text-muted">{t("coach.crossPractice.resetConfirm")}</p>
          <Button variant="danger" className={actionClass} onClick={reset}>{t("coach.crossPractice.resetYes")}</Button>
          <Button variant="soft" className={actionClass} onClick={() => setConfirmReset(false)}>{t("coach.crossPractice.cancel")}</Button>
        </div> : <Button variant="ghost" className={`${actionClass} self-start`} onClick={() => setConfirmReset(true)}>{t("coach.crossPractice.reset")}</Button>
      )}
      <CoachCrossCycleCard storageKey={storageKey} practice={entries} entries={historyEntries} sessions={sessions}
        busy={stage === "running" || stage === "review" || stage === "loading"} />
      <p className="m-0 text-xs leading-relaxed text-muted">{t("coach.crossPractice.scope", { count: count(CROSS_PRACTICE_LIMIT) })}</p>
    </section>
  );
}
