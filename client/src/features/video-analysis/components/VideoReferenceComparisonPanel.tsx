import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import type { ManualSession } from "../lib/manualSession";
import { prepareVideoReference, type VideoReferenceComparison } from "../lib/videoReferenceComparison";

type Props = {
  scramble: string;
  inspection: string;
  sourceKey: string;
  session: ManualSession;
  /** Fresh check of the exact read-only Timer entry, before and after the worker. */
  isCurrent: () => boolean;
  onTargetChanged: () => void;
};

/** A one-shot opt-in reference only; no write or sync to Timer/history/Coach. */
export function VideoReferenceComparisonPanel({ scramble, inspection, sourceKey, session, isCurrent, onTargetChanged }: Props) {
  const { t } = useLanguage();
  const snapshot = useMemo(() => {
    try { return { session, sourceKey, input: prepareVideoReference(scramble, inspection, session.moves.map(move => move.move)) }; }
    catch { return { session, sourceKey, input: null }; }
  }, [scramble, inspection, sourceKey, session]);
  const latest = useRef(snapshot);
  latest.current = snapshot;
  const [reviewed, setReviewed] = useState<typeof snapshot | null>(null);
  const [run, setRun] = useState<{ snapshot: typeof snapshot; status: "loading" | "error" | "ready"; comparison?: VideoReferenceComparison } | null>(null);
  const active = useRef<{ snapshot: typeof snapshot; controller: AbortController } | null>(null);
  useEffect(() => {
    // A user can confirm immediately after the new snapshot commits, before
    // its passive effect runs. Clear stale snapshots, never a fresh review/run.
    setReviewed(current => current === snapshot ? current : null);
    setRun(current => current?.snapshot === snapshot ? current : null);
    return () => {
      if (active.current?.snapshot === snapshot) {
        active.current.controller.abort();
        active.current = null;
      }
    };
  }, [snapshot]);
  const confirmed = reviewed === snapshot && Boolean(snapshot.input);
  const currentRun = run?.snapshot === snapshot ? run : null;
  const busy = currentRun?.status === "loading";
  const result = confirmed && currentRun?.status === "ready" ? currentRun.comparison : undefined;

  const confirm = () => {
    if (!snapshot.input) return;
    if (!isCurrent()) { onTargetChanged(); return; }
    setReviewed(snapshot);
  };
  const stop = () => {
    active.current?.controller.abort();
    active.current = null;
    setRun(null);
  };
  const compare = async () => {
    if (!confirmed || !snapshot.input || active.current) return;
    if (!isCurrent()) { onTargetChanged(); return; }
    const request = { snapshot, controller: new AbortController() };
    active.current = request;
    setRun({ snapshot, status: "loading" });
    const current = () => active.current === request && latest.current === snapshot && !request.controller.signal.aborted;
    try {
      // Fetch/initialize the existing solver only on an explicit comparison.
      const { solveVideoReference } = await import("../lib/videoReferenceSolver");
      if (!current()) return;
      const comparison = await solveVideoReference(snapshot.input, request.controller.signal);
      if (!current()) return;
      if (!isCurrent()) { onTargetChanged(); return; }
      setRun({ snapshot, status: "ready", comparison });
    } catch {
      if (current()) setRun({ snapshot, status: "error" });
    } finally {
      if (active.current === request) active.current = null;
    }
  };

  return (
    <section className="space-y-3 rounded-card bg-surface p-4" data-testid="video-reference">
      <h2 className="font-semibold text-ink">{t("video.reference.title")}</h2>
      <p className="text-sm leading-relaxed text-muted">{t("video.reference.scope")}</p>
      {!snapshot.input ? <p className="text-sm text-muted">{t("video.reference.ineligible")}</p> : !confirmed ? (
        <div className="space-y-2">
          <p className="text-sm text-muted">{t("video.reference.reviewHint")}</p>
          <Button variant="soft" size="plain" className="min-h-11 px-3 py-2 text-left text-sm whitespace-normal" onClick={confirm}>{t("video.reference.confirm")}</Button>
        </div>
      ) : (
        <>
          <p role="status" className="text-sm text-muted">{t("video.reference.reviewed")}</p>
          <div className="flex flex-wrap gap-2">
            {busy ? <Button variant="soft" className="min-h-11" onClick={stop}>{t("video.reference.cancel")}</Button> : (
              <Button className="min-h-11" onClick={() => void compare()}>{t(result ? "video.reference.retry" : "video.reference.run")}</Button>
            )}
            <Button variant="ghost" className="min-h-11" onClick={() => { stop(); setReviewed(null); }}>{t("video.metrics.undoReview")}</Button>
          </div>
        </>
      )}
      {busy ? <p role="status" className="text-sm text-muted">{t("video.reference.loading")}</p> : null}
      {confirmed && currentRun?.status === "error" ? <p role="alert" className="text-sm text-danger">{t("video.reference.error")}</p> : null}
      {result ? (
        <div className="space-y-3" data-testid="video-reference-result">
          <p className="text-sm text-muted">{t("video.reference.metricsNote")}</p>
          <table className="w-full [table-layout:fixed] text-left text-sm" aria-label={t("video.reference.countTitle")}>
            <thead><tr className="text-xs text-muted"><th scope="col" className="py-1 pr-2">{t("video.reference.metric")}</th><th scope="col" className="py-1 pr-2">{t("video.reference.video")}</th><th scope="col" className="py-1">{t("video.reference.solver")}</th></tr></thead>
            <tbody>{(["etm", "stm", "rotations"] as const).map(metric => (
              <tr key={metric}><th scope="row" className="py-1 pr-2 font-medium break-words">{t(`video.metrics.${metric}`)}</th><td className="py-1 tabular-nums">{result.actual.counts[metric]}</td><td className="py-1 tabular-nums">{result.reference.counts[metric]}</td></tr>
            ))}</tbody>
          </table>
          <h3 className="text-sm font-semibold">{t("video.reference.milestones")}</h3>
          <p className="text-xs leading-relaxed text-muted">{t("video.reference.milestoneNote")}</p>
          <table className="w-full [table-layout:fixed] text-left text-sm" aria-label={t("video.reference.milestones")}>
            <thead><tr className="text-xs text-muted"><th scope="col" className="py-1 pr-2">{t("video.reference.metric")}</th><th scope="col" className="py-1 pr-2">{t("video.reference.video")}</th><th scope="col" className="py-1">{t("video.reference.solver")}</th></tr></thead>
            <tbody>{(["Cross", "F2L", "OLL", "Solved"] as const).map(phase => (
              <tr key={phase}><th scope="row" className="py-1 pr-2 font-medium">{phase === "Solved" ? t("video.reference.solved") : phase}</th><td className="py-1 tabular-nums">{result.actual.milestones[phase]}{result.actual.disrupted[phase] ? <span className="block break-words text-xs text-muted">{t("video.reference.disrupted")}</span> : null}</td><td className="py-1 tabular-nums">{result.reference.milestones[phase]}{result.reference.disrupted[phase] ? <span className="block break-words text-xs text-muted">{t("video.reference.disrupted")}</span> : null}</td></tr>
            ))}</tbody>
          </table>
          <details className="rounded-panel bg-surface-2 p-3">
            <summary className="min-h-11 cursor-pointer text-sm font-semibold">{t("video.reference.sequences")}</summary>
            <h3 className="my-1 text-xs font-medium text-muted">{t("video.reference.video")}</h3><p className="break-words font-mono text-sm">{result.actual.moves.join(" ")}</p>
            <h3 className="my-1 text-xs font-medium text-muted">{t("video.reference.solver")}</h3><p className="break-words font-mono text-sm">{result.reference.moves.join(" ")}</p>
          </details>
        </div>
      ) : null}
    </section>
  );
}
