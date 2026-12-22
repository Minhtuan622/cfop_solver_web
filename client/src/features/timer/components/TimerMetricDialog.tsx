import { ChevronDown, ClipboardCheck, ImageDown } from "@/components/ui/Icon";
import { useState } from "react";
import { metricEvidence, type TimerMetricKey } from "@/lib/timerRecords";
import { formatSolveResult, type SolveHistoryEntry } from "@/lib/solveHistory";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/StudioDialog";
import { Button } from "@/components/ui/Button";

import { copyText } from "@/lib/copyText";
import { toast } from "sonner";
import { averageText } from "../lib/averageText";
import { exportAo5Image } from "../lib/timerImageExport";
import { MetricDetailCard } from "./MetricDetailCard";

export function TimerMetricDialog({
  selectedMetric,
  selectedMetricDetail,
  isThreeByThree,
  formatMetric,
  onClose,
  onExpandCube,
  onReplay,
  onAnalyze,
  nextRange,
}: {
  selectedMetric: TimerMetricKey | null;
  selectedMetricDetail: ReturnType<typeof metricEvidence> | null;
  isThreeByThree: boolean;
  formatMetric: (value: number | null | undefined) => string;
  onClose: () => void;
  onExpandCube: (entry: SolveHistoryEntry) => void;
  onReplay: (entry: SolveHistoryEntry) => void;
  onAnalyze?: (entry: SolveHistoryEntry) => void;
  /** Khoảng ao5/ao12 sau lượt kế. */
  nextRange?: { best: number | null; worst: number | null } | null;
}) {
  const { language, t } = useLanguage();
  const [copiedScrambleId, setCopiedScrambleId] = useState<string | null>(null);
  // Danh sách gọn trước, bấm vào lượt nào mới mở hình và scramble của lượt đó.
  const [openId, setOpenId] = useState("");
  const metricLabel = (key: TimerMetricKey) =>
    key === "pb"
      ? t("timer.pb")
      : key === "total"
        ? t("timer.total")
        : key.toUpperCase();
  const copyMetricScramble = (entry: SolveHistoryEntry) => {
    const complete = () => {
      setCopiedScrambleId(entry.id);
      window.setTimeout(
        () =>
          setCopiedScrambleId(current =>
            current === entry.id ? null : current
          ),
        1800
      );
    };
    void copyText(entry.input).then(copied => (copied ? complete() : toast.error(t("timer.copyFailed"))));
  };

  return (
    <Dialog
      open={Boolean(selectedMetric)}
      onOpenChange={open => !open && onClose()}
    >
      <DialogContent>
        <DialogHeader>
          <div>
            <DialogTitle>
              {t("timer.metricDetail")} ·{" "}
              {selectedMetric ? metricLabel(selectedMetric) : "—"}
            </DialogTitle>
            <DialogDescription>
              {selectedMetricDetail?.value === undefined
                ? t("timer.metricNotEnough")
                : selectedMetric === "total"
                  ? `${selectedMetricDetail.entries.length} ${t("timer.total").toLowerCase()}`
                : formatMetric(selectedMetricDetail?.value)}
            </DialogDescription>
          </div>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <div className="flex flex-wrap items-center gap-2" role="group">
              {(selectedMetric?.startsWith("ao") || selectedMetric === "mo3") &&
                selectedMetricDetail?.value !== undefined && (
                  <Button
                    variant="soft"
                    size="sm"
                    type="button"
                    icon={<ClipboardCheck aria-hidden="true" />}
                    onClick={() => {
                      const text = averageText(
                        `${metricLabel(selectedMetric)}: ${formatMetric(selectedMetricDetail.value)}`,
                        selectedMetricDetail.entries,
                        selectedMetricDetail.exclusions,
                      );
                      void copyText(text).then(copied =>
                        copied ? toast.success(t("timer.copyAverageDone")) : toast.error(t("timer.copyAverageFailed")),
                      );
                    }}
                  >
                    {t("timer.copyAverageShort")}
                  </Button>
                )}
              {isThreeByThree && selectedMetric === "ao5" && selectedMetricDetail && (
                <Button
                  variant="soft"
                  size="sm"
                  type="button"
                  icon={<ImageDown aria-hidden="true" />}
                  onClick={() =>
                    exportAo5Image(
                      selectedMetricDetail.entries,
                      selectedMetricDetail.exclusions,
                      selectedMetricDetail.value,
                      t,
                      language
                    )
                  }
                >
                  {t("timer.exportAo5")}
                </Button>
              )}
            </div>
            <span className="text-sm text-muted">
              {t("timer.solveCount", {
                count: selectedMetricDetail?.entries.length ?? 0,
              })}
            </span>
          </div>
          {nextRange && (selectedMetric === "ao5" || selectedMetric === "ao12") ? (
            <p className="mb-0 mt-4 rounded-panel bg-surface-2 px-4 py-3 text-sm text-ink">
              {t("timer.nextRange", { average: metricLabel(selectedMetric), best: formatMetric(nextRange.best), worst: formatMetric(nextRange.worst) })}
            </p>
          ) : null}
          {selectedMetricDetail?.entries.length ? (
            <div className="overflow-hidden rounded-panel bg-surface mt-4">
              {selectedMetricDetail.entries.map(entry => {
                const open = openId === entry.id || selectedMetricDetail.entries.length === 1;
                const exclusion = selectedMetricDetail.exclusions[entry.id];
                const result = formatSolveResult(entry).replace(/^00:/, "");
                return (
                  <div key={entry.id}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenId(open ? "" : entry.id)}
                      className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-primary/20"
                    >
                      <strong className="font-display text-lg tabular-nums text-ink">{exclusion ? `(${result})` : result}</strong>
                      {exclusion ? (
                        <span className="text-xs text-muted">{exclusion === "best" ? t("timer.bestDiscarded") : t("timer.worstDiscarded")}</span>
                      ) : null}
                      <ChevronDown aria-hidden="true" className={cn("ml-auto text-base text-muted transition-transform", open && "rotate-180")} />
                    </button>
                    {open ? (
                      <MetricDetailCard
                        entry={entry}
                        hideHeader
                        showCubeNet
                        copied={copiedScrambleId === entry.id}
                        onCopy={copyMetricScramble}
                        onExpand={onExpandCube}
                        onReplay={onReplay}
                        onAnalyze={onAnalyze}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-panel px-4 py-3 text-sm bg-surface-2 text-ink mt-4 mb-0">
              {t("timer.noScrambleYet")}
            </div>
          )}
        </div>
        <DialogFooter>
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
