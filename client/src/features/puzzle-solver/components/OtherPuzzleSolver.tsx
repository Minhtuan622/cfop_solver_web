import { ErrorNote } from "@/components/ui/ErrorNote";
import { copyText } from "@/lib/copyText";
import { MoveChip, moveStateAt } from "@/components/common/MoveChip";
import { useEffect, useMemo, useRef, useState } from "react";
import { scrollBehavior } from "@/lib/motion";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { SolutionStage } from "./SolutionStage";
import { PuzzleStatePainter } from "./PuzzleStatePainter";
import { ClockDialEditor } from "./ClockDialEditor";
import { FourByFourStatePainter } from "./FourByFourStatePainter";
import { nxnSolvedState } from "@/lib/nxnCube";
import { solveBigCubeState, solveFourByFourState } from "../lib/fourByFourState";
import { CLOCK_DIAL_COUNT } from "../lib/clockEngine";
import { invertClockAlgorithm } from "../lib/clockSolver";
import { PanelHeader, Surface } from "@/components/ui/DesignSystem";
import { PencilSquare, Play } from "@/components/ui/Icon";
import {
  loadStateModel,
  solveFromPainting,
  solvedStatePainting,
} from "../lib/stateSolve";
import type { KPuzzleId, Painting, StateModel } from "../lib/puzzleState";
import { SolverInputPanel } from "@/features/solver/components/SolverInputPanel";
import { SolverSolutionPanel } from "@/features/solver/components/SolverSolutionPanel";
import { SolverSolutionSidebar } from "@/features/solver/components/SolverSolutionSidebar";
import { useSolveRun } from "../lib/useSolveRun";
import { useSolverPlayback } from "@/features/solver/lib/useSolverPlayback";
import { useLanguage } from "@/contexts/LanguageContext";
import { generateTimerScramble } from "@/lib/timerEvents";
import {
  OTHER_PUZZLES,
  PuzzleSolveError,
  bigCubeSize,
  isBigCubePuzzle,
  solveOtherPuzzle,
  type OtherPuzzleId,
  type PuzzleSolveResult,
} from "../lib/puzzleSolve";

export function OtherPuzzleSolver({
  puzzle,
  mode = "scramble",
  initialScramble = "",
  autoSolve = false,
  onShareScramble,
}: {
  puzzle: OtherPuzzleId;
  initialScramble?: string;
  autoSolve?: boolean;
  onShareScramble?: (scramble: string | null) => void;
  mode?: "scramble" | "state";
}) {
  const { language, t } = useLanguage();
  const info = OTHER_PUZZLES[puzzle];
  const [scramble, setScramble] = useState(initialScramble);
  const [result, setResult] = useState<PuzzleSolveResult | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const kpuzzleId = info.puzzle as KPuzzleId;
  const [model, setModel] = useState<StateModel | null>(null);
  const [painting, setPainting] = useState<Painting>({});
  const [brush, setBrush] = useState("");
  const isClock = puzzle === "clock";
  const isBigCube = isBigCubePuzzle(puzzle);
  const isFourByFour = isBigCube || puzzle === "444red" || puzzle === "444yau" || puzzle === "444hoya" || puzzle === "444bld";
  const bigSize = isBigCube ? bigCubeSize(puzzle) : 4;
  const fourMethod = puzzle.endsWith("yau") ? "yau" : puzzle.endsWith("hoya") ? "hoya" : puzzle.endsWith("bld") ? "bld" : "reduction";
  const [fourState, setFourStateRaw] = useState(() => nxnSolvedState(bigSize));
  useEffect(() => {
    // Đổi giữa 4×4 và 5×5: đổi số nhãn dán nên bỏ trạng thái cũ.
    setFourStateRaw(current => (current.length === 6 * bigSize * bigSize ? current : nxnSolvedState(bigSize)));
    fourHistory.current = { past: [], future: [] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bigSize]);
  const [fourBrush, setFourBrush] = useState("U");
  const fourHistory = useRef<{ past: string[]; future: string[] }>({ past: [], future: [] });
  const [, bumpFourHistory] = useState(0);
  const setFourState = (next: string) => {
    if (next === fourState) return;
    fourHistory.current = { past: [...fourHistory.current.past, fourState].slice(-200), future: [] };
    setFourStateRaw(next);
    bumpFourHistory(count => count + 1);
  };
  const stepFourHistory = (direction: "undo" | "redo") => {
    const { past, future } = fourHistory.current;
    if (direction === "undo") {
      const previous = past[past.length - 1];
      if (previous === undefined) return;
      fourHistory.current = { past: past.slice(0, -1), future: [fourState, ...future] };
      setFourStateRaw(previous);
    } else {
      const [next, ...rest] = future;
      if (next === undefined) return;
      fourHistory.current = { past: [...past, fourState], future: rest };
      setFourStateRaw(next);
    }
    bumpFourHistory(count => count + 1);
    setResult(null);
    playback.setCursor(0);
  };
  const [dials, setDials] = useState<number[]>(() => new Array(CLOCK_DIAL_COUNT).fill(0));
  // Chỉ tính đầu vào đang dùng: scramble mặc định sinh xong muộn không được dừng lượt giải khối tô màu.
  const { begin, stop, loading, slow } = useSolveRun(
    mode === "state" ? [puzzle, mode, fourState, painting, dials] : [puzzle, mode, scramble]
  );
  const solvingText = slow ? t("otherPuzzles.solvingLong") : t("otherPuzzles.solving");
  const cancel = () => {
    if (stop()) setError(t("home.solverCancelled"));
  };

  const moves = useMemo(
    () => (result?.solution ? result.solution.split(" ") : []),
    [result]
  );
  const source = useMemo(
    () => (result ? { trace: moves } : null),
    [result, moves]
  );
  const playback = useSolverPlayback(source);

  useEffect(() => {
    let cancelled = false;
    void generateTimerScramble(info.scrambleEventId).then(next => {
      if (!cancelled) setScramble(current => current || next);
    });
    return () => {
      cancelled = true;
    };
  }, [info.scrambleEventId]);

  const shareScramble =
    mode === "state" ? (result?.scramble ?? null) : scramble.trim() || null;
  useEffect(() => {
    onShareScramble?.(shareScramble);
  }, [onShareScramble, shareScramble]);

  const autoSolveRef = useRef(autoSolve);
  // Điện thoại mở từ link mẫu: lời giải nằm dưới ô nhập, giải xong thì cuộn tới để khỏi tưởng chưa có gì.
  const revealRef = useRef(false);
  const solutionRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!result || !revealRef.current) return;
    revealRef.current = false;
    if (window.matchMedia?.("(max-width: 767px)").matches)
      solutionRef.current?.scrollIntoView?.({ behavior: scrollBehavior(), block: "start" });
  }, [result]);
  useEffect(() => {
    if (!autoSolveRef.current || mode !== "scramble" || !scramble.trim()) return;
    autoSolveRef.current = false;
    revealRef.current = true;
    void solve();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scramble, mode]);

  useEffect(() => {
    if (mode !== "state" || model || isClock || isFourByFour) return;
    let cancelled = false;
    void Promise.all([loadStateModel(kpuzzleId), solvedStatePainting(kpuzzleId)])
      .then(([loaded, solved]) => {
        if (cancelled) return;
        setModel(loaded);
        setPainting(solved);
        setBrush(loaded.faces[0]?.name ?? "");
      })
      .catch(() => {
        if (!cancelled) setError(t("otherPuzzles.error.solver-failed"));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, kpuzzleId, model]);

  const solveState = async () => {
    const run = begin();
    setError("");
    setResult(null);
    playback.setPlaying(false);
    playback.setCursor(0);
    try {
      if (isClock) {
        const { solveClockDialsWithPhases } = await import("../lib/clockEngine");
        const found = await solveClockDialsWithPhases(dials);
        if (found === null) throw new PuzzleSolveError("invalid-state");
        if (!run.current()) return;
        setResult({
          scramble: invertClockAlgorithm(found.solution),
          solution: found.solution,
          moves: found.solution ? found.solution.split(" ").length : 0,
          phases: found.phases,
        });
        return;
      }
      if (isFourByFour) {
        const found = isBigCube
          ? await solveBigCubeState(bigCubeSize(puzzle), fourState, fourMethod)
          : await solveFourByFourState(fourState, fourMethod);
        if (!run.current()) return;
        setResult({
          scramble: found.setup,
          solution: found.solution,
          moves: found.solution ? found.solution.split(" ").length : 0,
          phases: found.phases,
        });
        return;
      }
      const solved = await solveFromPainting(puzzle, painting);
      if (!run.current()) return;
      setResult({
        scramble: solved.setup,
        solution: solved.solution,
        moves: solved.solution ? solved.solution.split(" ").length : 0,
        ...(solved.phases ? { phases: solved.phases } : {}),
      });
    } catch (reason) {
      if (!run.current()) return;
      const code =
        reason instanceof PuzzleSolveError ? reason.code : "solver-failed";
      setError(t(`otherPuzzles.error.${code}`));
    } finally {
      run.end();
    }
  };

  const solve = async () => {
    const run = begin();
    setError("");
    setResult(null);
    playback.setPlaying(false);
    playback.setCursor(0);
    try {
      const solved = await solveOtherPuzzle(puzzle, scramble);
      if (run.current()) setResult(solved);
    } catch (reason) {
      if (!run.current()) return;
      const code =
        reason instanceof PuzzleSolveError ? reason.code : "solver-failed";
      setError(t(`otherPuzzles.error.${code}`));
    } finally {
      run.end();
    }
  };

  const randomScramble = async () => {
    setError("");
    setScramble(await generateTimerScramble(info.scrambleEventId));
    setResult(null);
    playback.setCursor(0);
  };

  const copy = async () => {
    if (!result) return;
    if (!(await copyText(result.solution))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1_500);
  };

  const cursor = playback.cursor;
  const stepMove = cursor > 0 ? (moves[cursor - 1] ?? "") : "";

  return (
    <div className="grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] gap-6 items-start">
      <div className="col-span-12 xl:col-span-8 flex flex-col gap-6 xl:only:col-start-3">
        {mode === "state" ? (
          <Surface>
            <PanelHeader
              className="px-6 pt-6 pb-2"
              icon={<PencilSquare />}
              title={t("home.inputTitle.state")}
            />
            <div className="px-6 pb-6">
              {isClock ? (
                <ClockDialEditor
                  dials={dials}
                  disabled={loading}
                  onChange={next => {
                    setDials(next);
                    setResult(null);
                    playback.setCursor(0);
                  }}
                  onReset={() => {
                    setDials(new Array(CLOCK_DIAL_COUNT).fill(0));
                    setResult(null);
                    playback.setCursor(0);
                  }}
                />
              ) : isFourByFour ? (
                <FourByFourStatePainter
                  size={bigSize}
                  value={fourState}
                  onChange={next => {
                    setFourState(next);
                    setResult(null);
                    playback.setCursor(0);
                  }}
                  brush={fourBrush}
                  onBrushChange={setFourBrush}
                  canUndo={fourHistory.current.past.length > 0}
                  canRedo={fourHistory.current.future.length > 0}
                  onUndo={() => stepFourHistory("undo")}
                  onRedo={() => stepFourHistory("redo")}
                  disabled={loading}
                />
              ) : model ? (
                <PuzzleStatePainter
                  kpuzzleId={kpuzzleId}
                  model={model}
                  painting={painting}
                  onChange={next => {
                    setPainting(next);
                    setResult(null);
                    playback.setCursor(0);
                  }}
                  brush={brush}
                  onBrushChange={setBrush}
                  onReset={() => {
                    void solvedStatePainting(kpuzzleId).then(setPainting);
                    setResult(null);
                    playback.setCursor(0);
                  }}
                  disabled={loading}
                />
              ) : (
                <p className="mb-0 text-sm text-muted">{t("common.loading")}</p>
              )}
              <div className="mt-4 flex gap-2">
                <Button
                  variant="primary"
                  className="grow px-6 py-3 text-base"
                  disabled={(!isClock && !isFourByFour && !model) || loading}
                  aria-busy={loading || undefined}
                  onClick={() => void solveState()}
                >
                  {loading ? (
                    <Spinner className="mr-2 inline-block size-3.5 align-[-0.125em]" />
                  ) : (
                    <Play className="text-lg mr-1" aria-hidden="true" />
                  )}
                  <span aria-live="polite">{loading ? solvingText : t("input.solve")}</span>
                </Button>
                {loading ? (
                  <Button type="button" variant="danger" size="plain" className="px-6 py-3 text-base" onClick={cancel}>
                    {t("home.cancelSolver")}
                  </Button>
                ) : null}
              </div>
              {error ? (
                <ErrorNote className="mt-3 mb-0">
                  {error}
                </ErrorNote>
              ) : null}
            </div>
          </Surface>
        ) : (
        <SolverInputPanel
          solverKind="cfop"
          mode="scramble"
          value={scramble}
          loading={loading}
          status={solvingText}
          error={error}
          stateValidation={null}
          recentStates={[]}
          hideCamera
          scramblePlaceholder={t("otherPuzzles.scramblePlaceholder")}
          onValueChange={next => {
            setScramble(next);
            setResult(null);
            playback.setCursor(0);
          }}
          onStateEdit={() => undefined}
          onRandomScramble={() => void randomScramble()}
          onSolve={() => void solve()}
          onCancel={cancel}
          onSelectRecentState={() => undefined}
          onRemoveRecentState={() => undefined}
          onCameraState={() => undefined}
        />
        )}

        {mode === "state" && !result ? null : (
        <div ref={solutionRef} className="scroll-mt-4">
        <SolverSolutionPanel
          view="3d"
          onViewChange={() => undefined}
          hideViewSwitch
          title={t(info.labelKey)}
          subtitle={t("otherPuzzles.note")}
          eyebrow={
            result
              ? `${t("guide.moveCounter")} · ${String(cursor).padStart(2, "0")} / ${String(moves.length).padStart(2, "0")}`
              : undefined
          }
          move={stepMove || null}
          moveLabel={t("guide.step")}
          turnCount={moves.length}
          hasResult={Boolean(result?.solution)}
          cursor={cursor}
          playing={playback.playing}
          playbackSpeed={playback.playbackSpeed}
          onTogglePlay={() => {
            playback.setPlaying(!playback.playing);
          }}
          onStep={delta => playback.selectCursor(cursor + delta, "step")}
          onReset={() => playback.selectCursor(0, "reset")}
          onSeek={next => playback.selectCursor(next, "seek")}
          onPlaybackSpeedChange={playback.setPlaybackSpeed}
        >
          <SolutionStage
            eventId={info.eventId}
            puzzle={info.puzzle}
            setup={result?.scramble ?? (mode === "scramble" ? scramble : "")}
            moves={moves}
            cursor={cursor}
            direction={playback.cubeMotion.direction}
            motionId={playback.cubeMotion.id}
            speed={playback.playbackSpeed}
            language={language}
            placeholder={t("otherPuzzles.stagePlaceholder")}
          />
        </SolverSolutionPanel>
        </div>
        )}
      </div>

      <SolverSolutionSidebar>
        {result ? (
          <div className="flex flex-col gap-3">
            <p className="mb-0 text-sm text-muted">
              {t("otherPuzzles.moves")}:{" "}
              <strong className="text-ink">{result.moves}</strong>
            </p>
            {moves.length ? (
              <div data-testid="other-puzzle-solution" className="flex flex-col gap-4">
                {(result.phases ?? [{ name: "", moves }]).map((phase, phaseIndex, list) => {
                  const offset = list
                    .slice(0, phaseIndex)
                    .reduce((sum, item) => sum + item.moves.length, 0);
                  if (!phase.moves.length) return null;
                  return (
                    <section key={phaseIndex}>
                      {phase.name ? (
                        <h3 className="mb-2 text-sm font-semibold tracking-tight">
                          {t(`phase.${phase.name}`)}{" "}
                          <span className="font-normal text-muted">
                            · {phase.moves.length}
                          </span>
                        </h3>
                      ) : null}
                      {phase.note ? (
                        <p className="mb-2 mt-0 text-xs text-muted">
                          {t("otherPuzzles.memo")}: <span className="font-mono text-ink">{phase.note}</span>
                        </p>
                      ) : null}
                      <ol className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                        {phase.moves.map((move, index) => {
                          const position = offset + index + 1;
                          return (
                            <li key={index}>
                              <MoveChip state={moveStateAt(position, cursor)} onClick={() => playback.selectCursor(position, "seek")}>
                                {move}
                              </MoveChip>
                            </li>
                          );
                        })}
                      </ol>
                    </section>
                  );
                })}
              </div>
            ) : (
              <p
                data-testid="other-puzzle-solution"
                className="mb-0 text-sm text-ink"
              >
                {t("otherPuzzles.alreadySolved")}
              </p>
            )}
            <div>
              <Button variant="soft" size="sm" onClick={() => void copy()}>
                {copied ? t("otherPuzzles.copied") : t("otherPuzzles.copy")}
              </Button>
            </div>
          </div>
        ) : undefined}
      </SolverSolutionSidebar>
    </div>
  );
}
