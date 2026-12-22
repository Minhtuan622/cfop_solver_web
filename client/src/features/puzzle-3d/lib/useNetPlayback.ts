import { useEffect, useMemo, useRef, useState } from "react";
import { applyNxnMoves, nxnSolvedState, parseNxnMoves } from "@/lib/nxnCube";
import { isCubeFamilyPuzzle, type PuzzleId } from "./puzzleIds";

/** Mỗi trạng thái của sơ đồ trải: sau scramble, rồi sau từng nước của lời giải. */
export function netFrames(puzzle: PuzzleId, scramble: string, alg: string): string[] | null {
  if (!isCubeFamilyPuzzle(puzzle)) return null;
  const size = Number(puzzle[0]);
  try {
    let state = applyNxnMoves(size, nxnSolvedState(size), scramble);
    const frames = [state];
    for (const move of parseNxnMoves(alg)) {
      state = applyNxnMoves(size, state, move);
      frames.push(state);
    }
    return frames;
  } catch {
    return null;
  }
}

/**
 * Trạng thái đang hiện của sơ đồ 2D, chạy từng nước theo tốc độ phát. Trả null khi không vẽ được
 * bằng sơ đồ (không phải khối N×N, hoặc ký hiệu lạ) để dùng hình của cubing.js.
 */
export function useNetPlayback(
  enabled: boolean,
  puzzle: PuzzleId,
  scramble: string,
  alg: string,
  runId: number | undefined,
  tempoScale = 1
): string | null {
  const frames = useMemo(() => (enabled ? netFrames(puzzle, scramble, alg) : null), [enabled, puzzle, scramble, alg]);
  const [shown, setShown] = useState<{ frames: string[] | null; step: number }>({ frames: null, step: 0 });
  // Đổi tốc độ giữa chừng không được phát lại từ đầu.
  const tempo = useRef(tempoScale);
  tempo.current = tempoScale;

  useEffect(() => {
    setShown({ frames, step: 0 });
    if (!frames || frames.length < 2) return;
    let step = 0;
    let timer = 0;
    const advance = () => {
      step += 1;
      setShown({ frames, step });
      if (step < frames.length - 1) timer = window.setTimeout(advance, 1000 / (tempo.current || 1));
    };
    timer = window.setTimeout(advance, 1000 / (tempo.current || 1));
    return () => window.clearTimeout(timer);
  }, [frames, runId]);

  if (!frames) return null;
  return frames[shown.frames === frames ? shown.step : 0]!;
}
