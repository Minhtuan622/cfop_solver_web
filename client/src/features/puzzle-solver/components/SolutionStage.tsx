import type { ReactNode } from "react";
import { isSquareOneAlgorithm } from "@/lib/squareOneModel";
import { CubeAlgorithmReplay } from "@/components/common/CubeAlgorithmReplay";
import type { PuzzleId } from "@/features/puzzle-3d/lib/puzzleIds";
import type { TimerEventId } from "@/lib/timerEvents";

const VALID_ALG =
  /^(?:(?:(?:[URFDLB]w?|[urfdlb]|[MESxyz]|\d[URFDLB]w|[A-Z]{2,3}v?|[URFDLB]v)(?:\+\+|--|\d?'?)|(?:UR|DR|DL|UL|ALL|[URDL])\d{1,2}[+-])(?:\s+|$))*$/;

export function isPlayableAlgorithm(text: string) {
  return VALID_ALG.test(text.trim() + " ") || !text.trim();
}

export function SolutionStage({
  eventId,
  puzzle,
  setup,
  moves,
  cursor,
  direction = "forward",
  motionId,
  language,
  placeholder,
  speed = 1,
  compactOnDesk = false,
  compactOnPhone = false,
  nativeColors = false,
}: {
  eventId: TimerEventId;
  puzzle: PuzzleId;
  setup: string;
  moves: readonly string[];
  cursor: number;
  direction?: "forward" | "backward";
  motionId: number;
  language: "vi" | "en";
  placeholder?: ReactNode;
  speed?: number;
  /** Máy tính: khối thấp hơn một chút để cả màn Làm theo vừa một màn hình. */
  compactOnDesk?: boolean;
  /** Điện thoại: khối thấp hơn để các nước và nút Tiếp nằm cùng màn hình với khối. */
  compactOnPhone?: boolean;
  /** Giữ màu WCA (U trắng, F xanh) cho setup viết theo khung scramble. */
  nativeColors?: boolean;
}) {
  const playable = puzzle === "square1" ? isSquareOneAlgorithm(setup) : isPlayableAlgorithm(setup);
  const ready = setup.trim() !== "" && playable;
  if (!ready)
    return (
      <div className={`mx-auto grid h-64 w-full max-w-xl place-items-center sm:h-80 px-6 text-center text-sm text-muted${compactOnDesk ? " desk:h-60" : ""}`}>
        {placeholder}
      </div>
    );
  const forward = direction === "forward" && cursor > 0;
  const applied = moves.slice(0, forward ? cursor - 1 : cursor).join(" ");
  const step = forward ? (moves[cursor - 1] ?? "") : "";
  return (
    <div className={`mx-auto w-full max-w-xl sm:h-80 ${compactOnPhone ? "h-48" : "h-64"}${compactOnDesk ? " desk:h-60" : ""}`}>
      <CubeAlgorithmReplay
        eventId={eventId}
        puzzle={puzzle}
        scramble={`${setup} ${applied}`.trim()}
        algorithm={step}
        language={language}
        replayToken={motionId}
        tempoScale={3.4 * speed}
        nativeColors={nativeColors}
      />
    </div>
  );
}
