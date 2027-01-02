import { useEffect, useMemo, useRef, useState } from "react";
import { PuzzleScramblePreview } from "@/components/common/PuzzleScramblePreview";
import { liveSolutionFrame } from "@/lib/liveSolution";
import { tokenizeSolution } from "@/lib/solutionNotation";
import type { TimerEventId } from "@/lib/timerEvents";

/**
 * Khối 3D hiện trạng thái sau scramble + các nước solution đã nhập; nước vừa thêm sẽ xoay,
 * xoá hoặc sửa nước thì nhảy thẳng tới trạng thái mới.
 */
export function LiveSolutionPreview({
  eventId,
  scramble,
  solution,
  language,
  wcaFrame = false,
}: {
  eventId: TimerEventId;
  scramble: string;
  solution: string;
  language: "vi" | "en";
  /** Lời giải viết theo thế cầm WCA (smart cube): không xoay màu cross xuống đáy. */
  wcaFrame?: boolean;
}) {
  const moves = useMemo(() => tokenizeSolution(eventId, solution), [eventId, solution]);
  const previous = useRef<string[]>(moves);
  // Mở hộp thoại với solution đã lưu thì hiện luôn trạng thái cuối, không chạy lại từ đầu.
  const [frame, setFrame] = useState({ setup: moves.join(" "), animate: "", run: 0 });

  useEffect(() => {
    const next = liveSolutionFrame(previous.current, moves);
    previous.current = moves;
    setFrame(current => ({
      setup: next.setupMoves.join(" "),
      animate: next.animateMoves.join(" "),
      run: current.run + 1,
    }));
  }, [moves]);

  return (
    <div className="h-48 sm:h-64 lg:h-72">
      <PuzzleScramblePreview
        eventId={eventId}
        scramble={scramble}
        language={language}
        wcaFrame={wcaFrame}
        solutionHold
        setupAlg={frame.setup}
        animationAlg={frame.animate}
        animationRunId={frame.run}
        tempoScale={3}
      />
    </div>
  );
}
