import { lazy, Suspense, useMemo, useState, type ReactNode } from "react";
import { validateEntrySolution } from "@/lib/entrySolution";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { phaseTpsFromSolution } from "./timerAnalysis";

// Hộp phát lại có biểu đồ TPS (recharts): chỉ tải khi mở lần đầu.
const TimerReplayDialog = lazy(async () => ({
  default: (await import("../components/TimerReplayDialog")).TimerReplayDialog,
}));

const SolveAnalysisDialog = lazy(async () => ({
  default: (await import("../components/SolveAnalysisDialog")).SolveAnalysisDialog,
}));

/**
 * Phát lại 3D và phân tích sâu một lượt giải. Dùng chung cho trang Bấm giờ và Kết quả:
 * gọi `openReplay` / `openAnalysis` rồi đặt `dialogs` ở cuối trang.
 */
export function useSolveReplay(): {
  openReplay: (entry: SolveHistoryEntry) => Promise<void>;
  openAnalysis: (entry: SolveHistoryEntry) => void;
  dialogs: ReactNode;
} {
  const [replay, setReplay] = useState<SolveHistoryEntry | null>(null);
  const [replayRunId, setReplayRunId] = useState(0);
  const [analysisEntry, setAnalysisEntry] = useState<SolveHistoryEntry | null>(null);
  // Giữ hộp phát lại trong cây sau lần mở đầu, để hiệu ứng đóng vẫn chạy như cũ.
  const [replayMounted, setReplayMounted] = useState(false);

  const openReplay = async (entry: SolveHistoryEntry) => {
    const validation = await validateEntrySolution(entry, entry.solution);
    if (!validation.ok || validation.moveCount === 0) return;
    setReplayMounted(true);
    setReplay({ ...entry, solution: validation.normalized, moves: validation.moveCount });
    setReplayRunId(0);
  };

  const replayText = replay?.solution ?? "";
  const replayTps = replay && replay.elapsedMs > 0 ? replay.moves / (replay.elapsedMs / 1000) : 0;
  const phaseTps = useMemo(() => (replay ? phaseTpsFromSolution(replay.solution) : []), [replay]);

  const dialogs = (
    <>
      {replayMounted ? (
        <Suspense fallback={null}>
          <TimerReplayDialog
            replay={replay}
            replayText={replayText}
            replayTps={replayTps}
            phaseTps={phaseTps}
            replayRunId={replayRunId}
            onPlay={() => setReplayRunId(value => value + 1)}
            onClose={() => setReplay(null)}
            onAnalyze={entry => {
              setReplay(null);
              setAnalysisEntry(entry);
            }}
          />
        </Suspense>
      ) : null}
      {analysisEntry ? (
        <Suspense fallback={null}>
          <SolveAnalysisDialog entry={analysisEntry} onClose={() => setAnalysisEntry(null)} />
        </Suspense>
      ) : null}
    </>
  );

  return { openReplay, openAnalysis: setAnalysisEntry, dialogs };
}
