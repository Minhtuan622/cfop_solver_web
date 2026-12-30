import { formatSolveTime } from "@/lib/solveHistory";
import { PageOptions, type PageLayoutOptions } from "@/components/common/PageOptions";
import { useLayoutPrefs, type BlockDef } from "@/lib/layoutPrefs";
import { useDeskLayout, type DeskColumn, type DeskPanelDef } from "@/lib/deskLayout";
import { DeskLayout, type DeskPanel } from "@/components/common/DeskLayout";
import { Fragment, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { invertMove } from "@/lib/invertMove";
import { Grid, RotateCcw, Undo2 } from "@/components/ui/Icon";
import { RoundButton } from "@/components/ui/DesignSystem";
import { OptionsChoices, OptionsGroup, OptionsRow } from "@/components/common/OptionsSheet";
import { PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { PlayClearDialog } from "@/features/play/components/PlayClearDialog";
import { PlayCubeOverlay } from "@/features/play/components/PlayCubeOverlay";
import { PlayHistoryPanel } from "@/features/play/components/PlayHistoryPanel";
import { PlayKeysPanel } from "@/features/play/components/PlayKeysPanel";
import { PlayPatternsPanel, type PatternFilter } from "@/features/play/components/PlayPatternsPanel";
import { CubeNet } from "@/components/common/CubeNet";
import { PlayRacePanel } from "@/features/play/components/PlayRacePanel";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useFitStage } from "@/lib/useFitStage";
import type { PlayMode, RaceStatus } from "@/features/play/lib/playTypes";
import { PlayMovePad } from "@/features/play/components/PlayMovePad";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import { Cube3DGuide } from "@/components/common/Cube3DGuide";
import {
  matchesPatternAnyRotation,
  PATTERN_DIFFICULTIES,
  patternState,
  readPatternParam,
  type PlayPattern,
} from "@/features/play/lib/patterns";
import {
  isPlayMoveAllowed,
  isPlaySolved,
  playApplyMoves,
  playDimension,
  playKeyOptions,
  playPuzzleLabel,
  playSolvedState,
  playStateFromScramble,
  randomPlayScramble,
  readPlayPuzzle,
  usesLayerSelection,
  writePlayPuzzle,
  type PlayPuzzle,
  PLAY_PUZZLES,
} from "@/features/play/lib/playPuzzles";
import {
  DEFAULT_LAYER_SELECTION,
  inspectionPenalty,
  normalizePlayKey,
  playActionForKey,
  type LayerSelection,
} from "@/features/play/lib/playCube";
import { addPlayHistory, clearPlayHistory, deletePlayHistory, playEntryPuzzle, readPlayHistory, type PlayHistoryEntry } from "@/features/play/lib/playHistory";

const PLAY_PRESETS = ["focus", "balanced"] as const;
const PLAY_LAYOUT_BLOCKS: readonly BlockDef[] = [
  { id: "history", presets: ["balanced", "analysis"] },
  { id: "keys", presets: ["balanced", "analysis"] },
];

const PLAY_DESK_PANELS: readonly DeskPanelDef[] = [{ id: "cube", locked: true }, { id: "history" }, { id: "keys" }];
const PLAY_DESK_DEFAULT: readonly DeskColumn[] = [
  { span: 8, ids: ["cube"] },
  { span: 4, ids: ["history", "keys"] },
];

export default function PlayPage() {
  const { t, language } = useLanguage();
  const [patternId, setPatternId] = useState<string | null>(() =>
    typeof window === "undefined" ? null : readPatternParam(window.location.search),
  );
  const [mode, setMode] = useState<PlayMode>(() => (patternId ? "patterns" : "free"));
  const [patternFilter, setPatternFilter] = useState<PatternFilter>("all");
  const [patternTarget, setPatternTarget] = useState<PlayPattern | null>(null);
  const patternTargetRef = useRef<PlayPattern | null>(null);
  const [puzzle, setPuzzle] = useState<PlayPuzzle>(readPlayPuzzle);
  const [state, setState] = useState(() => playSolvedState(puzzle));
  const stateRef = useRef(state);
  const prevStateRef = useRef(state);
  const [move, setMove] = useState<string | undefined>(undefined);
  const [transition, setTransition] = useState<"idle" | "move">("idle");
  const [transitionId, setTransitionId] = useState(0);
  const [selection, setSelection] = useState<LayerSelection>(DEFAULT_LAYER_SELECTION);
  const selectionRef = useRef(DEFAULT_LAYER_SELECTION);
  const [moveCount, setMoveCount] = useState(0);
  const moveCountRef = useRef(0);
  const movesRef = useRef<string[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [scramble, setScramble] = useState(() => randomPlayScramble(puzzle));
  const [status, setStatus] = useState<RaceStatus>("idle");
  const statusRef = useRef<RaceStatus>(status);
  const [inspectionLeft, setInspectionLeft] = useState(15);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startRef = useRef(0);
  const inspectionStartRef = useRef(0);
  const inspectionMsRef = useRef(0);
  const penaltyRef = useRef<"none" | "+2" | "DNF">("none");
  const [inspectionEnabled, setInspectionEnabled] = useState(true);
  const [entries, setEntries] = useState<PlayHistoryEntry[]>(() => readPlayHistory());
  const [clearOpen, setClearOpen] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [padOpen, setPadOpen] = useState(false);
  /** Điện thoại: số nước, lịch sử và phím tắt gom sau nút ⋯; màn chính chỉ còn khối và bàn nút; chế độ, loại khối cũng nằm trong bảng Tùy chọn. */
  const layoutPrefs = useLayoutPrefs("play", PLAY_LAYOUT_BLOCKS);
  const desk = useDeskLayout("play", PLAY_DESK_PANELS, PLAY_DESK_DEFAULT, layoutPrefs.isVisible);
  const asideBlocks = layoutPrefs.orderedDefs.filter(def => layoutPrefs.isVisible(def.id));
  const narrowScreen = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const playContentRef = useRef<HTMLDivElement>(null);
  // Điện thoại đứng và màn ngang thấp: khối 3D co giãn cho vừa chỗ trống để cả màn không phải cuộn.
  // Màn thấp đo riêng cột khối, vì bàn nút xoay nằm ở cột bên cạnh.
  const phonePortrait = useMediaQuery("(max-width: 639px)");
  const shortScreen = useMediaQuery("(orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const cubeColumnRef = useRef<HTMLDivElement>(null);
  /** Cửa sổ máy tính hay máy tính bảng thấp: khung khối lấy theo chiều cao còn lại, không để khối tràn dưới màn hình. */
  const lowScreen = useMediaQuery("(min-width: 640px) and (max-height: 700px)");
  const fitStage = phonePortrait || shortScreen || lowScreen;
  const fittedStage = useFitStage(shortScreen || lowScreen ? cubeColumnRef : playContentRef, {
    enabled: fitStage,
    base: narrowScreen ? 300 : 420,
    min: shortScreen ? 140 : lowScreen ? 220 : 176,
    max: shortScreen || !lowScreen ? 360 : 480,
  });

  const commitCube = (prev: string, next: string, token?: string) => {
    prevStateRef.current = prev;
    stateRef.current = next;
    setState(next);
    if (token) {
      setMove(token);
      setTransition("move");
      setTransitionId(id => id + 1);
    } else {
      setMove(undefined);
      setTransition("idle");
    }
  };

  const resetSelection = () => {
    selectionRef.current = DEFAULT_LAYER_SELECTION;
    setSelection(DEFAULT_LAYER_SELECTION);
  };

  const resetCube = (freshScramble: boolean, nextPuzzle: PlayPuzzle = puzzle) => {
    const solved = playSolvedState(nextPuzzle);
    stateRef.current = solved;
    prevStateRef.current = solved;
    setState(solved);
    setMove(undefined);
    setTransition("idle");
    movesRef.current = [];
    setCanUndo(false);
    moveCountRef.current = 0;
    setMoveCount(0);
    resetSelection();
    if (freshScramble) setScramble(randomPlayScramble(nextPuzzle));
    setStatus("idle");
    setElapsedMs(0);
    setInspectionLeft(15);
  };

  const recordSolve = (penalty: "none" | "+2" | "DNF", elapsed: number) => {
    setEntries(
      addPlayHistory({
        elapsedMs: Math.round(elapsed),
        inspectionMs: Math.round(inspectionMsRef.current),
        penalty,
        scramble,
        solution: movesRef.current.join(" "),
        moves: moveCountRef.current,
        puzzle,
      }),
    );
  };

  const finishIfSolved = () => {
    if (!isPlaySolved(puzzle, stateRef.current)) return;
    const elapsed = performance.now() - startRef.current;
    recordSolve(penaltyRef.current, elapsed);
    toast.success(t("play.solveRecorded", { time: formatSolveTime(elapsed) }));
    resetCube(true);
  };

  const applyMoveToken = (token: string, rotation: boolean) => {
    const prev = stateRef.current;
    const next = playApplyMoves(puzzle, prev, token);
    commitCube(prev, next, token);
    movesRef.current = [...movesRef.current, token];
    setCanUndo(true);
    if (!rotation) {
      moveCountRef.current += 1;
      setMoveCount(moveCountRef.current);
    }
    checkPatternTarget(next);
  };

  /** Chơi tự do: lùi nước vừa xoay (kể cả xoay cả khối). Giải có giờ thì không, vì nước đã đi tính vào lượt. */
  const undoMove = () => {
    const last = movesRef.current.at(-1);
    if (mode !== "free" || !last) return;
    const token = invertMove(last);
    const prev = stateRef.current;
    commitCube(prev, playApplyMoves(puzzle, prev, token), token);
    movesRef.current = movesRef.current.slice(0, -1);
    if (!/^[xyz]/.test(last)) moveCountRef.current -= 1;
    setMoveCount(moveCountRef.current);
    setCanUndo(movesRef.current.length > 0);
  };

  const checkPatternTarget = (cubeState: string) => {
    const target = patternTargetRef.current;
    if (!target || puzzle !== "333" || !matchesPatternAnyRotation(cubeState, patternState(target))) return;
    toast.success(t("play.patternMatched", { name: language === "vi" ? target.nameVi : target.nameEn }));
    updatePatternTarget(null);
  };

  const updatePatternTarget = (target: PlayPattern | null) => {
    patternTargetRef.current = target;
    setPatternTarget(target);
  };

  const selectPattern = (id: string | null) => {
    setPatternId(id);
    if (typeof window === "undefined") return;
    window.history.replaceState(null, "", id ? `/play?pattern=${encodeURIComponent(id)}` : "/play");
  };

  const practicePattern = (pattern: PlayPattern) => {
    if (puzzle !== "333") {
      writePlayPuzzle("333");
      setPuzzle("333");
    }
    setMode("free");
    resetCube(false, "333");
    updatePatternTarget(pattern);
    selectPattern(null);
  };

  const dispatchMove = (token: string, rotation: boolean) => {
    if (!isPlayMoveAllowed(puzzle, token, rotation)) return;
    if (mode === "race") {
      const cur = statusRef.current;
      if (cur === "armed") {
        const now = performance.now();
        inspectionMsRef.current = 0;
        penaltyRef.current = "none";
        startRef.current = now;
        setElapsedMs(0);
        setStatus("solving");
        statusRef.current = "solving";
        applyMoveToken(token, rotation);
        finishIfSolved();
        return;
      }
      if (cur === "inspection") {
        if (!rotation) {
          const now = performance.now();
          const ins = now - inspectionStartRef.current;
          inspectionMsRef.current = ins;
          penaltyRef.current = inspectionPenalty(ins);
          startRef.current = now;
          setElapsedMs(0);
          setStatus("solving");
          statusRef.current = "solving";
        }
        applyMoveToken(token, rotation);
        finishIfSolved();
        return;
      }
      if (cur === "solving") {
        applyMoveToken(token, rotation);
        finishIfSolved();
      }
      return;
    }
    applyMoveToken(token, rotation);
  };

  const onSpace = () => {
    if (mode !== "race" || status !== "idle") return;
    const scrambled = playStateFromScramble(puzzle, scramble);
    stateRef.current = scrambled;
    prevStateRef.current = playSolvedState(puzzle);
    setState(scrambled);
    setMove(undefined);
    setTransition("idle");
    movesRef.current = [];
    setCanUndo(false);
    moveCountRef.current = 0;
    setMoveCount(0);
    resetSelection();
    penaltyRef.current = "none";
    inspectionMsRef.current = 0;
    if (inspectionEnabled) {
      inspectionStartRef.current = performance.now();
      setInspectionLeft(15);
      setStatus("inspection");
      statusRef.current = "inspection";
    } else {
      setStatus("armed");
      statusRef.current = "armed";
    }
  };

  const onEscape = () => {
    if (mode === "race" && status === "solving") {
      recordSolve("DNF", performance.now() - startRef.current);
      toast.error(t("play.solveDnf"));
      resetCube(true);
      return;
    }
    resetCube(false);
  };

  useEffect(() => {
    statusRef.current = status;
    if (status !== "inspection" && status !== "solving") return undefined;
    let raf = 0;
    const tick = () => {
      if (statusRef.current === "inspection") {
        setInspectionLeft(
          Math.max(0, 15 - (performance.now() - inspectionStartRef.current) / 1000),
        );
      } else if (statusRef.current === "solving") {
        setElapsedMs(performance.now() - startRef.current);
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [status]);

  const handlerRef = useRef<(event: KeyboardEvent) => void>(() => undefined);
  handlerRef.current = event => {
    if (clearOpen || mode === "patterns") return;
    const target = event.target as HTMLElement | null;
    if (
      target &&
      target.closest(
        "input, textarea, select, [contenteditable='true'], [role='dialog']",
      )
    ) {
      return;
    }
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "z") {
      if (mode !== "free") return;
      event.preventDefault();
      undoMove();
      return;
    }
    const key = normalizePlayKey(event);
    if (!key) return;
    const action = playActionForKey(key, selectionRef.current, playKeyOptions(puzzle));
    if (!action) return;
    if (
      key === " " &&
      target?.closest(
        "button, a[href], [role='tab'], [role='switch'], input, summary",
      )
    ) {
      return;
    }
    switch (action.kind) {
      case "camera":
        return;
      case "space":
        event.preventDefault();
        if (!event.repeat) onSpace();
        return;
      case "escape":
        onEscape();
        return;
      case "layer":
        event.preventDefault();
        if (!usesLayerSelection(puzzle)) return;
        selectionRef.current = action.selection;
        setSelection(action.selection);
        return;
      case "move":
        event.preventDefault();
        dispatchMove(action.move, action.rotation);
    }
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => handlerRef.current(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const switchMode = (next: PlayMode) => {
    if (next === mode) return;
    setMode(next);
    resetCube(false);
    if (next !== "patterns") selectPattern(null);
    if (next === "race") updatePatternTarget(null);
  };

  const switchPuzzle = (next: PlayPuzzle) => {
    if (next === puzzle || (mode === "race" && status !== "idle")) return;
    writePlayPuzzle(next);
    setPuzzle(next);
    resetCube(true, next);
  };

  const newScramble = () => {
    if (status !== "idle") return;
    setScramble(randomPlayScramble(puzzle));
    resetCube(false);
  };

  const raceBusy = mode === "race" && status !== "idle";
  const puzzleEntries = entries.filter(entry => playEntryPuzzle(entry) === puzzle);

  const playLayout: PageLayoutOptions = {
    desk,
    title: t("play.layout.title"),
    preset: layoutPrefs.layout.preset,
    presets: PLAY_PRESETS,
    blocks: layoutPrefs.orderedDefs.map(def => ({ id: def.id, label: t(`play.layout.${def.id}`), visible: layoutPrefs.isVisible(def.id) })),
    onPreset: layoutPrefs.setPreset,
    onToggle: layoutPrefs.setVisible,
    onReorder: layoutPrefs.setOrder,
    onReset: layoutPrefs.reset,
    custom: layoutPrefs.custom,
    device: layoutPrefs.device,
  };
  const pageTools = (
    <>
      {mode === "free" ? (
        <RoundButton label={t("play.undo")} icon={<Undo2 />} disabled={!canUndo} onClick={undoMove} />
      ) : null}
      <RoundButton
        label={t("play.resetCube")}
        icon={<RotateCcw />}
        onClick={event => {
          event.currentTarget.blur();
          resetCube(false);
        }}
      />
      {/* Hoa văn mở bằng một chạm: qua "Tùy chọn" thì phải ba chạm mới tới được mẫu. */}
      {mode !== "patterns" && !raceBusy ? (
        <RoundButton
          label={t("play.modePatterns")}
          icon={<Grid />}
          onClick={event => {
            event.currentTarget.blur();
            switchMode("patterns");
          }}
        />
      ) : null}
      <PageOptions layout={playLayout}>
        {close => (
          <>
            <OptionsChoices<PlayMode>
              title={t("play.modeLabel")}
              value={mode}
              options={[
                { value: "free", label: t("play.modeFree") },
                { value: "race", label: t("play.modeRace") },
                { value: "patterns", label: t("play.modePatterns") },
              ]}
              onChange={next => {
                switchMode(next);
                close();
              }}
            />
            {mode !== "patterns" ? (
              <OptionsChoices<PlayPuzzle>
                title={t("play.puzzleLabel")}
                value={puzzle}
                options={PLAY_PUZZLES.map(id => ({ value: id, label: playPuzzleLabel(id) }))}
                disabled={raceBusy}
                onChange={next => {
                  switchPuzzle(next);
                  close();
                }}
              />
            ) : (
              <OptionsChoices<PatternFilter>
                title={t("play.patternFilter")}
                value={patternFilter}
                options={(["all", ...PATTERN_DIFFICULTIES] as const).map(value => ({ value, label: t(`play.patternLevel.${value}`) }))}
                onChange={next => {
                  setPatternFilter(next);
                  close();
                }}
              />
            )}
            {mode !== "patterns" ? (
              <div className="hidden lg:block pad:!hidden">
                <OptionsGroup title={t("play.options.pad")}>
                  <OptionsRow
                    icon={<Grid aria-hidden="true" />}
                    label={padOpen ? t("play.hidePad") : t("play.showPad")}
                    onClick={() => {
                      setPadOpen(value => !value);
                      close();
                    }}
                  />
                </OptionsGroup>
              </div>
            ) : null}
            <div className="flex flex-col gap-5 sm:hidden">
              <OptionsGroup title={t("play.options.history")}>
                <PlayHistoryPanel
                  entries={puzzleEntries}
                  puzzleLabel={playPuzzleLabel(puzzle)}
                  onDelete={id => setEntries(deletePlayHistory(id))}
                  onClear={() => setClearOpen(true)}
                />
              </OptionsGroup>
              <OptionsGroup title={t("play.options.keys")}>
                <PlayKeysPanel open={keysOpen} onToggle={() => setKeysOpen(open => !open)} puzzle={puzzle} />
              </OptionsGroup>
            </div>
          </>
        )}
      </PageOptions>
    </>
  );
  const cubeBody = (
          <div ref={playContentRef} className="sm:px-2">
            {mode === "patterns" ? (
              <>
              <div className="flex items-center justify-between gap-3">
                <h2 className="m-0 text-base font-bold text-ink">
                  {t("play.modePatterns")}
                  {patternFilter !== "all" ? ` · ${t(`play.patternLevel.${patternFilter}`)}` : ""}
                </h2>
                {pageTools}
              </div>
              <PlayPatternsPanel
                filter={patternFilter}
                selectedId={patternId}
                onSelect={selectPattern}
                onPractice={practicePattern}
                stageHeight={shortScreen ? 220 : narrowScreen ? 280 : 360}
                fitStage={narrowScreen}
              />
              </>
            ) : (
            <>
            {/* Máy tính bảng xoay ngang và màn ngang thấp: bàn nút xoay nằm cạnh khối, không phải cuộn xuống mới bấm được. */}
            <div className="pad:landscape:grid pad:landscape:grid-cols-[minmax(0,1fr)_min(17rem,45%)] pad:landscape:items-center pad:landscape:gap-x-6 short:grid short:grid-cols-[minmax(0,1fr)_min(17rem,45%)] short:!items-start short:gap-x-3">
            <div ref={cubeColumnRef} className="min-w-0">
            <div className="rounded-card bg-surface p-2 sm:p-3 short:!p-1">
              <div className="flex flex-wrap items-center gap-3 px-2 pb-2 pt-1">
                <div className="min-w-[6rem] flex-1">
                  <h2 className="m-0 font-display text-lg font-bold leading-tight text-ink sm:text-2xl">
                    {playPuzzleLabel(puzzle)} · {t(mode === "race" ? "play.modeRace" : "play.modeFree")}
                  </h2>
                  <p className="m-0 text-xs font-semibold tabular-nums text-muted">
                    {/* Điện thoại: chưa xoay nước nào thì chỗ "0 nước" nói cho người mới biết vuốt được trên khối. */}
                    {mode === "free" && moveCount === 0 ? (
                      <>
                        <span className="hidden coarse:max-sm:inline">{t("play.swipeHint")}</span>
                        <span className="coarse:max-sm:hidden">{t("play.movesLabel", { count: moveCount })}</span>
                      </>
                    ) : (
                      t("play.movesLabel", { count: moveCount })
                    )}
                    {usesLayerSelection(puzzle) ? (
                      <span className="max-sm:hidden"> · {t("play.layersLabel", { oSl: selection.oSl, oSr: selection.oSr })}</span>
                    ) : null}
                  </p>
                </div>
                <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">{pageTools}</div>
              </div>
              <div className="relative">
              <Cube3DGuide whiteTop
                state={state}
                dimension={playDimension(puzzle)}
                previousState={prevStateRef.current}
                move={move}
                step={transitionId}
                transition={transition}
                transitionId={transitionId}
                turnDurationMs={170}
                surface="light"
                bare
                initialOrbit={0.55}
                initialPitch={0.3}
                orbitKeys
                // Chưa bắt đầu lượt có giờ thì khối bị khoá, kéo đâu cũng chỉ xoay góc nhìn.
                onTurn={mode === "race" && status === "idle" ? undefined : token => dispatchMove(token, false)}
                stageHeight={fittedStage}
                fitStage={fitStage}
              />
              <PlayCubeOverlay
                mode={mode}
                status={status}
                elapsedMs={elapsedMs}
                inspectionLeft={inspectionLeft}
              />
              </div>
            </div>

            {patternTarget && mode === "free" ? (
              <div className="mt-2 flex items-center gap-3 rounded-panel bg-surface-2 p-3">
                <span className="w-16 shrink-0" aria-hidden="true">
                  <CubeNet whiteTop state={patternState(patternTarget)} compact />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="m-0 text-sm font-bold text-ink">
                    {t("play.patternTarget", { name: language === "vi" ? patternTarget.nameVi : patternTarget.nameEn })}
                  </p>
                  <p className="m-0 text-xs text-muted">{t("play.patternTargetHint")}</p>
                </div>
                <button type="button" className={buttonClass("soft", "sm")} onClick={() => updatePatternTarget(null)}>
                  {t("play.patternTargetClear")}
                </button>
              </div>
            ) : null}

            {mode === "race" ? (
              <PlayRacePanel
                status={status}
                scramble={scramble}
                inspectionEnabled={inspectionEnabled}
                onInspectionChange={setInspectionEnabled}
                busy={raceBusy}
                onNewScramble={newScramble}
                onStart={onSpace}
                onCancel={onEscape}
              />
            ) : (
              <>
                <p className="mb-0 mt-2 text-center text-xs text-muted coarse:hidden max-sm:hidden">{t("play.freeHint")}</p>
                <p className="mb-0 mt-2 hidden text-center text-xs text-muted coarse:block max-sm:!hidden">{t("play.freeHintTouch")}</p>
              </>
            )}

            </div>
            <div className={cn("mt-4 max-sm:mt-3 pad:landscape:mt-0 short:mt-0", padOpen ? "" : "lg:hidden pad:!block")}>
              <PlayMovePad
                puzzle={puzzle}
                onMove={dispatchMove}
                disabled={mode === "race" && status === "idle"}
              />
            </div>
            </div>

            </>
            )}
          </div>
  );
  const historyNode = (
    <PlayHistoryPanel
      entries={puzzleEntries}
      puzzleLabel={playPuzzleLabel(puzzle)}
      onDelete={id => setEntries(deletePlayHistory(id))}
      onClear={() => setClearOpen(true)}
    />
  );
  const keysNode = <PlayKeysPanel open={keysOpen} onToggle={() => setKeysOpen(open => !open)} puzzle={puzzle} />;
  const deskPanels: DeskPanel[] = [
    { id: "cube", label: t("play.title"), locked: true, node: <section className="min-w-0">{cubeBody}</section> },
    { id: "history", label: t("play.layout.history"), node: historyNode },
    { id: "keys", label: t("play.layout.keys"), node: keysNode },
  ];
  return (
    <div className={pageContainerClass("wide", "max-md:pb-2 desk:flex desk:h-full desk:flex-col")}>
      <h1 className="sr-only sm:hidden short:!block">{t("play.title")}</h1>
      <div className="max-sm:hidden short:hidden desk:shrink-0">
      <PageHeader
        quiet
        title={t("play.title")}
        description={t("play.subtitle")}
      />
      </div>

      {desk.custom ? (
        <DeskLayout controls={desk} panels={deskPanels} />
      ) : (
      <div className="grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] gap-3 sm:gap-6 max-sm:mt-1 xl:desk:min-h-0 xl:desk:flex-1 xl:desk:grid-rows-[minmax(0,1fr)]">
        <section className={cn(asideBlocks.length ? "col-span-12 xl:col-span-8" : "col-span-12", "xl:desk:min-h-0 xl:desk:overflow-y-auto xl:desk:scroll-hidden")}>
          {cubeBody}
        </section>

        {asideBlocks.length ? (
          <aside className="col-span-12 flex flex-col gap-6 max-sm:hidden xl:col-span-4 xl:desk:min-h-0 xl:desk:overflow-y-auto xl:desk:pb-2 xl:desk:scroll-hidden">
            {asideBlocks.map(def => (
              <Fragment key={def.id}>{def.id === "history" ? historyNode : keysNode}</Fragment>
            ))}
          </aside>
        ) : null}
      </div>
      )}



      <PlayClearDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        count={entries.length}
        onConfirm={() => setEntries(clearPlayHistory())}
      />
    </div>
  );
}
