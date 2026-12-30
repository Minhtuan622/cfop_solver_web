import { formatDateTime, localeOf } from "@/lib/locale";
import { formatSeconds } from "@/lib/formatShortSolveTime";
import { ClipboardCheck, ImageDown, Play } from "@/components/ui/Icon";
import { useEffect, useMemo, useState } from "react";
import { CubeNet } from "@/components/common/CubeNet";
import { validateEntrySolution } from "@/lib/entrySolution";
import { isThreeByThreeEvent, normalizeTimerEventId } from "@/lib/timerEvents";
import { splitSummary } from "../lib/timerAnalysis";
import { videoEndpointEvidence } from "../lib/videoEndpointEvidence";
import { formatSolveResult, type SolveHistoryEntry } from "@/lib/solveHistory";
import { useLanguage } from "@/contexts/LanguageContext";
import { IconButton } from "@/components/ui/StudioUI";
import { Button } from "@/components/ui/Button";

import { buttonClass } from "@/components/ui/Button";

import { safeScrambleState } from "../lib/timerScrambleState";
import { exportSolveImage } from "../lib/timerImageExport";
import { Badge } from "@/components/ui/Badge";

export function MetricDetailCard({
  entry,
  exclusion,
  showCubeNet,
  copied,
  onCopy,
  onExpand,
  onReplay,
  onAnalyze,
  hideHeader = false,
}: {
  /** Thời gian và nhãn đã nằm ở hàng bấm mở phía trên. */
  hideHeader?: boolean;
  entry: SolveHistoryEntry;
  exclusion?: "best" | "worst";
  showCubeNet: boolean;
  copied: boolean;
  onCopy: (entry: SolveHistoryEntry) => void;
  onExpand: (entry: SolveHistoryEntry) => void;
  onReplay: (entry: SolveHistoryEntry) => void;
  onAnalyze?: (entry: SolveHistoryEntry) => void;
}) {
  const { language, t } = useLanguage();
  const isThreeByThree = isThreeByThreeEvent(
    normalizeTimerEventId(entry.eventId)
  );
  const state = useMemo(
    () => safeScrambleState(entry.input),
    [entry.input]
  );
  const isVideo = entry.source === "video";
  const videoEvidence = useMemo(() => isVideo ? videoEndpointEvidence(entry) : null, [entry, isVideo]);
  const [canReplay, setCanReplay] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setCanReplay(false);
    if (!entry.solution.trim()) return;
    void validateEntrySolution(entry, entry.solution)
      .then(result => {
        if (!cancelled) setCanReplay(result.ok && result.moveCount > 0);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [entry]);
  return (
    <article className="block px-4 py-3 text-sm">
      <div className="grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] gap-4 items-center">
        {isThreeByThree && showCubeNet && (
          <div className="col-span-12">
            <Button
              variant="secondary"
              size="xs"
              type="button"
              onClick={() => onExpand(entry)}
              aria-label={t("timer.enlargeCubeNet")}
            >
              <CubeNet state={state} compact />
            </Button>
          </div>
        )}
        <div className="col-span-12">
          <div className={hideHeader ? "hidden" : "flex flex-wrap items-start justify-between gap-2"}>
            <div>
              <strong className="text-lg">{formatSolveResult(entry)}</strong>
              <small className="block text-muted">
                {formatDateTime(entry.createdAt, localeOf(language))}
              </small>
            </div>
            <div className="flex flex-wrap gap-1">
              {entry.penalty !== "none" && (
                <span
                  className={
                    entry.penalty === "DNF"
                      ? "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-none tracking-wide bg-danger text-on-danger"
                      : "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-none tracking-wide bg-warning text-on-warning"
                  }
                >
                  {entry.penalty}
                </span>
              )}
              {entry.source === "bluetooth" && (
                <Badge tone="info" className="gap-1">
                  BLE
                </Badge>
              )}
              {entry.source === "smartcube" && (
                <Badge tone="info" className="gap-1">
                  CUBE
                </Badge>
              )}
              {exclusion && (
                <span
                  className={
                    exclusion === "best"
                      ? "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-none tracking-wide bg-success text-on-success"
                      : "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-none tracking-wide bg-danger text-on-danger"
                  }
                >
                  {exclusion === "best"
                    ? t("timer.bestDiscarded")
                    : t("timer.worstDiscarded")}
                </span>
              )}
            </div>
          </div>
          <p className="font-mono break-words mt-2 mb-2">{entry.input}</p>
          {isVideo ? (
            <div className="text-xs text-muted mb-1">
              <p className="mb-1">{t("analysis.videoMarkedDuration")}: {formatSeconds(entry.elapsedMs)}s · {t("analysis.videoTurns", { count: entry.moves })}</p>
              {videoEvidence?.splits.length ? (
                <><p className="mb-1">{t("analysis.videoPhaseTitle")}</p>
                <p className="font-mono mb-1">{splitSummary({ ...entry, phaseSplits: videoEvidence.splits })}</p></>
              ) : null}
              <p className="mb-1">{t("analysis.videoEndpointNote")}</p>
            </div>
          ) : entry.phaseSplits.length > 0 || entry.moves > 0 ? (
            <p className="text-xs text-muted mb-1 font-mono">
              {entry.phaseSplits.length ? `${splitSummary(entry)} · ` : ""}
              {entry.moves} {t("timer.smartCube.moves")} ·{" "}
              {(entry.moves / (entry.elapsedMs / 1000)).toFixed(2)} TPS
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <IconButton
              label={
                copied ? t("timer.scrambleCopied") : t("timer.copyScramble")
              }
              icon={<ClipboardCheck className="text-lg" />}
              onClick={() => onCopy(entry)}
              className={`${buttonClass("secondary", "sm")}`}
            />
            {canReplay ? (
              <IconButton
                label={t("timer.playSolution")}
                icon={<Play className="text-lg" />}
                onClick={() => onReplay(entry)}
                className={`${buttonClass("secondary", "sm")}`}
              />
            ) : (
              <span className="text-sm text-muted">
                {t("timer.noSavedSolution")}
              </span>
            )}
            {entry.moveTimes && onAnalyze ? (
              <Button
                variant="secondary"
                size="sm"
                type="button"
                onClick={() => onAnalyze(entry)}
              >
                {t("analysis.open")}
              </Button>
            ) : null}
            <IconButton
              label={t("timer.shareSolveImage")}
              icon={<ImageDown className="text-lg" />}
              onClick={() => exportSolveImage(entry, language)}
              className={`${buttonClass("secondary", "sm")}`}
            />
          </div>
        </div>
      </div>
    </article>
  );
}
