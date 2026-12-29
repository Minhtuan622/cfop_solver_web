import { publicOrigin } from "@/lib/nativeApp";
import { formatSeconds } from "@/lib/formatShortSolveTime";
import { useMemo, useState } from "react";
import { Link2, Play, Timer } from "@/components/ui/Icon";
import { recordedInWcaFrame } from "@/lib/entrySolution";
import { buildReplayPath } from "@/lib/replayLink";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PuzzleScramblePreview } from "@/components/common/PuzzleScramblePreview";
import { Button } from "@/components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/StudioDialog";
import { shareOrCopy } from "@/lib/share";
import { useLanguage } from "@/contexts/LanguageContext";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { normalizeTimerEventId } from "@/lib/timerEvents";
import { videoEndpointEvidence } from "../lib/videoEndpointEvidence";
import type { phaseTpsFromSolution } from "../lib/timerAnalysis";

export function TimerReplayDialog({
  replay,
  replayText,
  replayTps,
  phaseTps,
  replayRunId,
  onPlay,
  onClose,
  onAnalyze,
}: {
  replay: SolveHistoryEntry | null;
  replayText: string;
  replayTps: number;
  phaseTps: ReturnType<typeof phaseTpsFromSolution>;
  replayRunId: number;
  onPlay: () => void;
  onClose: () => void;
  onAnalyze?: (entry: SolveHistoryEntry) => void;
}) {
  const { language, t } = useLanguage();
  const [linkCopied, setLinkCopied] = useState(false);
  const isVideo = replay?.source === "video";
  const evidence = useMemo(() => replay && isVideo ? videoEndpointEvidence(replay) : null, [replay, isVideo]);
  const splits = isVideo ? evidence?.splits ?? [] : replay?.phaseSplits ?? [];
  const shareLink = () => {
    if (!replay) return;
    const url = `${publicOrigin()}${buildReplayPath({ ...replay, ...(recordedInWcaFrame(replay) ? { frame: "wca" as const } : {}) })}`;
    void shareOrCopy({ title: t("replay.shareTitle"), url }).then(outcome => {
      if (outcome !== "copied") return;
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 1800);
    });
  };
  return (
    <Dialog
      open={Boolean(replay)}
      onOpenChange={open => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <div>
            <DialogTitle>{t("timer.playbackTitle")}</DialogTitle>
            <DialogDescription>
              <span className="font-mono break-words">
                {replayText}
              </span>
            </DialogDescription>
          </div>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {replayText.trim() ? (
            <div className="grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] gap-4">
              <div className="col-span-12 lg:col-span-7">
                {replay?.inputKind === "scramble" ? (
                  <div className="min-h-[16rem] h-full rounded-card overflow-hidden">
                    <PuzzleScramblePreview
                      eventId={normalizeTimerEventId(replay?.eventId)}
                      scramble={replay?.input ?? ""}
                      language={language}
                      wcaFrame={recordedInWcaFrame(replay)}
                      animationAlg={replayText}
                      animationRunId={replayRunId}
                    />
                  </div>
                ) : (
                  <div className="rounded-card bg-surface h-full flex flex-col items-center justify-center text-center p-5 sm:p-6">
                    <Timer className="text-4xl text-muted mb-4" />
                    <p className="text-sm text-muted mb-0">
                      {t("timer.replayStateSolve")}
                    </p>
                  </div>
                )}
              </div>
              <div className="col-span-12 lg:col-span-5">
                <div className="rounded-card bg-surface h-full">
                  <div className="p-5 sm:p-6">
                    <p className="text-sm font-semibold text-muted mb-1">
                      {isVideo ? t("analysis.videoNotationLabel") : t("timer.moves")}
                    </p>
                    <p className="text-3xl font-bold tracking-tight sm:text-4xl font-mono">
                      {replay?.moves ?? 0}
                    </p>
                    <p className="text-sm text-muted">
                      {isVideo && replay ? <>{t("analysis.videoMarkedDuration")}: {formatSeconds(replay.elapsedMs)}s · {t("analysis.videoEndpointNote")}</> : <>{t("timer.tps")} {replayTps.toFixed(2)}</>}
                    </p>
                    {splits.length ? (
                      <div className="mt-4">
                        <p className="text-sm font-semibold mb-1">
                          {t(isVideo ? "analysis.videoPhaseTitle" : "timer.splitTimes")}
                        </p>
                        <div className="grid grid-cols-12 gap-1">
                          {splits.map(split => (
                            <div
                              key={split.phase}
                              className="col-span-6"
                            >
                              <span className="text-sm text-muted">
                                {split.phase}{" "}
                              </span>
                              <strong className="text-sm">
                                {formatSeconds(split.elapsedMs)}s
                              </strong>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    {isVideo ? null : phaseTps.length ? (
                      <div className="mt-4">
                        <p className="text-sm font-semibold mb-1">
                          {t("timer.tpsByPhase")}
                        </p>
                        <div className="h-64">
                          <ResponsiveContainer
                            width="100%"
                            height="100%"
                          >
                            <BarChart data={phaseTps}>
                              <XAxis
                                dataKey="phase"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 9 }}
                              />
                              <YAxis
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 9 }}
                                width={24}
                              />
                              <Tooltip
                                formatter={value => [
                                  `${Number(value).toFixed(2)} TPS`,
                                  t("timer.tps"),
                                ]}
                              />
                              <Bar
                                dataKey="tps"
                                fill="var(--chart-1)"
                                radius={[2, 2, 0, 0]}
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-panel px-4 py-3 text-sm bg-surface-2 text-ink py-2 mt-4 mb-0">
                        {t("timer.tpsEmpty")}
                      </div>
                    )}
                    <Button
                      variant="primary"
                      size="md"
                      className="w-full mt-4 gap-1"
                      type="button"
                      onClick={onPlay}
                    >
                      <Play className="text-base mr-1" />
                      {t("timer.playSolution")}
                    </Button>
                    {replay?.moveTimes && onAnalyze ? (
                      <Button
                        variant="secondary"
                        size="md"
                        className="w-full mt-2"
                        type="button"
                        onClick={() => onAnalyze(replay)}
                      >
                        {t("analysis.open")}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-panel px-4 py-3 text-sm bg-surface-2 text-ink mb-0">
              {t("timer.noSolution")}
            </div>
          )}
        </div>
        <DialogFooter>
          {replay?.inputKind === "scramble" && replayText.trim() ? (
            <Button variant="secondary" size="md" type="button" className="gap-1" onClick={shareLink}>
              <Link2 className="text-base" aria-hidden="true" />
              {linkCopied ? t("replay.linkCopied") : t("replay.share")}
            </Button>
          ) : null}
          <Button
            variant="secondary"
            size="md"
            type="button"
            onClick={onClose}
          >
            {t("timer.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
