import { publicOrigin } from "@/lib/nativeApp";
import { readExperience } from "@/lib/experience";
import { copyText } from "@/lib/copyText";
import { readStateDraft, writeStateDraft } from "@/features/solver/lib/stateDraft";
import { stateMessage } from "@/features/solver/lib/stateMessage";
import { SolutionComparison } from "@/features/solver/components/SolutionComparison";
import { UserSolutionComparison } from "@/features/solver/components/UserSolutionComparison";
import { RotationFreeNotation } from "@/features/solver/components/RotationFreeNotation";
import { alternativeOpening, isVerifiedOpeningCandidate, isVerifiedSameOpeningCandidate, isVerifiedSameOpeningOrderCandidate, sameOpeningSlotOrder, sameOpeningSlotOrders, sameSolutionSequence, rankDistinctCandidates, secondTargetSlotOrder, isVerifiedSecondTargetCandidate } from "@/features/solver/lib/solutionComparison";
import { ViewPicker, viewGroup } from "@/components/common/ViewPicker";
import { useEffect, useMemo, useRef, useState } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { Button } from "@/components/ui/Button";
import { OptionsGroup, OptionsRow } from "@/components/common/OptionsSheet";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { StatusFeedback, pageGutterClass } from "@/components/ui/StudioUI";
import { ReportProblemLink } from "@/components/common/ReportProblemLink";
import { cn } from "@/lib/utils";
import { SOLVED_STATE } from "@/components/common/CubeNet";
import { BldReport } from "@/features/bld";
import {
  CROSS_COLOR_KEY,
  CfopReport,
  CopySolutionButton,
  LastLayerOutcomeBanner,
  OpeningOutcomeBanner,
  SolverChooseStep,
  SolverDetails,
  SolverF2LOptions,
  SolverFollowGuide,
  SolverInputPanel,
  SolverWizardStepper,
  activeFollowStep,
  phaseFollowSteps,
  chunkFollowSteps,
  type SolverWizardStep,
  SolverSolutionPanel,
  SolverSolutionSidebar,
  SolverToolbar,
  openingOutcomeOf,
  phaseAt,
  readRecentStates,
  rememberRecentState,
  writeRecentStates,
  type RecentCubeState,
  type SolverInputMode,
  type SolverKind,
  DEFAULT_SOLVE_METHOD_ID,
  isMethodPuzzle,
  solveMethodByChoice,
  solveMethodById,
  solveMethodByShareKind,
  SOLVE_METHODS,
  useSolverPlayback,
  useSolverSettingsState,
  useStateValidation,
  unsupportedMove,
} from "@/features/solver";
import { SmartCubeStateButton } from "@/features/timer/components/SmartCubeStateButton";
import {
  heldNotationResult,
  solutionStage,
  scrambledState,
  solutionSetupRotation,
  wcaStateToStudio,
} from "@/lib/scrambleOrientation";
import { simplePhase, useLanguage } from "@/contexts/LanguageContext";
import { randomThreeByThreeScramble } from "@/lib/cubeScramble";
import { formatStepsText, openingModeLabel } from "@/features/solver/lib/solverPresentation";
import {
  FaceletStatePainter,
  OtherPuzzleSolver,
  SolutionStage,
  PuzzleKindPicker,
  ShareLinkButton,
  buildShareUrl,
  parseShareParams,
  OTHER_PUZZLES,
  OTHER_PUZZLE_IDS,
  PuzzleSolveError,
  faceletsToPainting,
  loadStateModel,
  solveFromPainting,
  solveOtherPuzzle,
  useSolveRun,
  type PuzzleSolveResult,
  type ShareKind,
  type SolveChoice,
  type OtherPuzzleId,
} from "@/features/puzzle-solver";
import { readBldProfile, writeBldProfile, planBldPlaybackOffThread, playableBldMoves, useBldRuntimeCatalogs } from "@/features/bld";
import {
  analyzeBldInBrowser,
  cancelSolverInBrowser,
  solveInBrowser,
  SolverCancelledError,
  SolverLimitError,
  SolverTimeoutError,
  warmSolverInBrowser,
  type BldResult,
  type CrossColor,
  type F2LSlot,
  type LastLayerMode,
  type OpeningMode,
  type XCrossOptions,
  type SolverResult,
} from "@/lib/solverRuntime";

type ComparisonRun = {
  original: SolverResult;
  alternative: SolverResult | null;
  sameOpening: SolverResult | null;
  sameOpeningAttempted: boolean;
  extraSameOpening: { firstSlot: F2LSlot; secondSlot?: F2LSlot; result: SolverResult }[];
  extraAttemptedSlots: F2LSlot[];
  error: string;
  mode: SolverInputMode;
  value: string;
  initialState: string;
  crossColor: CrossColor;
  requestedOpening: OpeningMode;
  lastLayer: LastLayerMode;
  openingDepth: number;
  openingFindResult: boolean;
  directNodeBudget: number;
  slots: XCrossOptions;
};

export default function Home() {
  const { language, t } = useLanguage();
  const [shared] = useState(() => parseShareParams(window.location.search));
  const sharedThreeByThree =
    shared && (shared.kind === "cfop" || shared.kind === "bld")
      ? shared
      : null;
  const sharedMethod = shared ? solveMethodByShareKind(shared.kind) : undefined;
  const sharedPuzzleMethod = sharedMethod?.engine === "puzzle" ? shared : null;
  const sharedCubeScramble = sharedThreeByThree?.scramble ?? sharedPuzzleMethod?.scramble;
  const [mode, setMode] = useState<SolverInputMode>(
    sharedThreeByThree?.facelets ? "state" : sharedCubeScramble ? "scramble" : "state"
  );
  // Luồng ba màn: chọn cách giải, nhập khối, làm theo. Link chia sẻ vào thẳng màn Làm theo.
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const [inputMenuOpen, setInputMenuOpen] = useState(false);
  const [step, setStep] = useState<SolverWizardStep>(() =>
    shared ? (sharedMethod?.flow === "wizard" ? "follow" : "input") : "choose"
  );
  const [puzzleResult, setPuzzleResult] = useState<PuzzleSolveResult | null>(null);
  // Phương pháp giải lấy từ bảng đăng ký (`solveMethods.ts`), không gắn cứng theo tên.
  const [methodId, setMethodId] = useState(() => sharedMethod?.id ?? DEFAULT_SOLVE_METHOD_ID);
  // Trang chủ đã hỏi trình độ thì màn chọn cách giải gắn nhãn gợi ý theo đúng câu trả lời đó.
  const [recommendedId] = useState(() => {
    const experience = readExperience();
    return experience === "new" ? "lbl" : experience === "fast" ? "cfop" : undefined;
  });
  const method = solveMethodById(methodId);
  const usesPuzzleEngine = method.engine === "puzzle";
  /** Chỉ còn dùng cho bộ giải CFOP/BLD và giao diện cũ của BLD. */
  const solverKind: SolverKind = method.engine === "bld" ? "bld" : "cfop";
  const [puzzleKind, setPuzzleKind] = useState<"333" | Exclude<OtherPuzzleId, "333fm">>(
    shared && !sharedMethod ? (shared.kind as Exclude<OtherPuzzleId, "333fm">) : "333"
  );
  const [otherShare, setOtherShare] = useState<string | null>(null);
  const autoSolveShared = useRef(Boolean(shared));
  const [otherMode, setOtherMode] = useState<SolverInputMode>("scramble");
  const {
    crossColor,
    setCrossColor,
    opening,
    openingDepth,
    openingFindResult,
    directNodeBudget,
    lastLayer,
    preferredSlot,
    setPreferredSlot,
    excludedSlots,
    setExcludedSlots,
    resetDefaults,
  } = useSolverSettingsState();
  const [initialScramble] = useState(() => sharedCubeScramble ?? "");
  // Link chia sẻ thắng bản tô dở.
  const [startState] = useState(() => sharedThreeByThree?.facelets ?? (shared ? null : readStateDraft()) ?? SOLVED_STATE);
  const [value, setValue] = useState(mode === "state" ? startState : initialScramble);
  const [savedScramble, setSavedScramble] = useState(initialScramble);
  const [savedState, setSavedState] = useState(startState);
  useEffect(() => {
    if (mode === "state" && !shared) writeStateDraft(value);
  }, [mode, value, shared]);
  const [result, setResult] = useState<SolverResult | null>(null);
  const [comparison, setComparison] = useState<ComparisonRun | null>(null);
  const moreSearchRef = useRef<{ current: () => boolean } | null>(null);
  const puzzleMoves = useMemo(
    () => (puzzleResult?.solution ? puzzleResult.solution.split(" ") : []),
    [puzzleResult]
  );
  const [bldResult, setBldResult] = useState<BldResult | null>(null);
  const [bldProfile, setBldProfile] = useState(() => readBldProfile());
  const { catalogs: bldCatalogs } = useBldRuntimeCatalogs();
  const [bldPlan, setBldPlan] = useState<{ moves: string[]; solved: boolean } | null>(null);
  useEffect(() => {
    setBldPlan(null);
    if (!(solverKind === "bld" && mode === "scramble" && bldResult && bldCatalogs)) return;
    let cancelled = false;
    planBldPlaybackOffThread({ scramble: savedScramble, catalogs: bldCatalogs, profile: bldProfile }).then(
      plan => {
        if (!cancelled) setBldPlan(plan);
      },
      () => {
        if (!cancelled) setBldPlan(null);
      }
    );
    return () => {
      cancelled = true;
    };
    // chỉ tính lại khi có kết quả mới, không tính lại mỗi lần gõ công thức riêng
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solverKind, mode, bldResult, bldCatalogs, savedScramble]);
  // Chuỗi chưa giải xong khối thì không diễn; giao diện quay về chế độ ghi nhớ như khi chưa có lời giải.
  const bldMoves = playableBldMoves(bldPlan);
  const playbackSource = useMemo(
    () => result ?? (puzzleResult ? { trace: puzzleMoves } : bldMoves.length ? { trace: bldMoves } : null),
    [result, puzzleResult, puzzleMoves, bldMoves]
  );
  const {
    cursor,
    setCursor,
    playing,
    setPlaying,
    playbackSpeed,
    setPlaybackSpeed,
    cubeMotion,
    selectCursor,
    resetToStart,
  } = useSolverPlayback(playbackSource);
  const { begin, stop, loading, slow } = useSolveRun(
    [puzzleKind, mode, methodId, step, value, method.engine === "cfop" ? crossColor : null,
      ...(method.engine === "cfop"
        ? [opening, lastLayer, openingDepth, openingFindResult, directNodeBudget, preferredSlot, excludedSlots.join(",")]
        : [null, null, null, null, null, null, null])],
    cancelSolverInBrowser
  );
  const [solverStatus, setSolverStatus] = useState("");
  const [error, setError] = useState("");
  const stateValidation = useStateValidation({
    enabled: mode === "state",
    value,
    language,
    incompleteMessage: t("home.incompleteState"),
  });
  const [recentStates, setRecentStates] = useState<RecentCubeState[]>(() =>
    readRecentStates()
  );
  useEffect(() => {
    warmSolverInBrowser().catch(() => undefined);
  }, []);
  useEffect(() => {
    writeBldProfile(bldProfile);
  }, [bldProfile]);
  const stateHistory = useRef<{ past: string[]; future: string[] }>({
    past: [],
    future: [],
  });
  const [, setStateHistoryVersion] = useState(0);

  const currentStep = result?.trace[cursor - 1];
  const displayResult = useMemo(
    () => (result ? heldNotationResult(result, crossColor) : null),
    [crossColor, result]
  );
  const setupRotation = useMemo(
    () => solutionSetupRotation(crossColor),
    [crossColor]
  );
  const currentStepLabel = displayResult?.trace[cursor - 1]?.move;
  const activePhase = phaseAt(result, cursor);
  const totalMoves = result?.trace.length ?? bldMoves.length;
  const openingTelemetry = result?.opening;
  const lastLayerTelemetry = result?.last_layer;
  const openingOutcome = useMemo(() => openingOutcomeOf(result), [result]);

  async function runSolver() {
    if (mode === "state" && !stateValidation?.valid) {
      setError(stateValidation ? stateMessage(stateValidation, t, value) : t("home.validatingState"));
      return;
    }
    const run = begin();
    setPlaying(false);
    setError("");
    setSolverStatus(t("home.preparing"));
    try {
      await new Promise<void>(resolve => {
        window.requestAnimationFrame(() => resolve());
        window.setTimeout(resolve, 50);
      });
      if (!run.current()) return;
      if (solverKind === "bld") {
        setSolverStatus(t("home.buildingMemo"));
        const next = await analyzeBldInBrowser(
          mode,
          mode === "state" ? wcaStateToStudio(value.trim()) : value.trim()
        );
        if (!run.current()) return;
        setBldResult(next);
        setResult(null);
        resetToStart();
        if (mode === "state") saveRecentState(value.trim(), crossColor);
        return;
      }
      setSolverStatus(
        t("home.searching", { opening: openingModeLabel(opening, language) })
      );
      const initialState = mode === "state" ? value.trim() : scrambledState(value.trim());
      const next = await solveInBrowser(
        "state",
        initialState,
        crossColor,
        opening,
        { preferredSlot, excludedSlots },
        lastLayer,
        openingDepth,
        openingFindResult,
        directNodeBudget
      );
      if (!run.current()) return;
      setResult(next);
      setComparison(isVerifiedOpeningCandidate(next, initialState, crossColor, opening, { preferredSlot, excludedSlots, openingFindResult, lastLayer }) ? {
        original: next,
        alternative: null,
        sameOpening: null,
        sameOpeningAttempted: false,
        extraSameOpening: [],
        extraAttemptedSlots: [],
        error: "",
        mode,
        value: value.trim(),
        initialState,
        crossColor,
        requestedOpening: opening,
        lastLayer,
        openingDepth,
        openingFindResult,
        directNodeBudget,
        slots: { preferredSlot, excludedSlots: [...excludedSlots] },
      } : null);
      setBldResult(null);
      setPuzzleResult(null);
      resetToStart();
      if (mode === "state") saveRecentState(value.trim(), crossColor);
      setStep("follow");
    } catch (reason) {
      if (!run.current()) return;
      if (reason instanceof SolverCancelledError)
        setError(t("home.solverCancelled"));
      else if (reason instanceof SolverTimeoutError)
        setError(t("home.solverTimeout"));
      else if (reason instanceof SolverLimitError)
        setError(t("home.solverLimit"));
      else {
        const bad = mode === "scramble" && reason instanceof Error ? unsupportedMove(value, reason.message) : null;
        setError(
          bad
            ? t("solverWizard.badMove", bad)
            : reason instanceof Error
              ? reason.message
              : t("home.solverFailedDetail")
        );
      }
    } finally {
      run.end();
    }
  }

  // Use the settings and exact state of the successful original run, not a later draft.
  // Both solve paths share useSolveRun's cancellation/timeout handling.
  const comparable =
    comparison && result &&
    (result === comparison.original || result === comparison.alternative || result === comparison.sameOpening ||
      comparison.extraSameOpening.some(entry => result === entry.result)) &&
    comparison.mode === mode && comparison.value === value.trim() &&
    comparison.crossColor === crossColor ? comparison : null;

  const sameOpeningOrder = comparable && !comparable.sameOpeningAttempted
    ? sameOpeningSlotOrder(comparable.original, comparable.crossColor) : null;
  // A second explicit action offers the remaining first targets, up to two.
  // A fully successful standard search may try one verified second target.
  const moreOrders = comparable?.sameOpeningAttempted
    ? sameOpeningSlotOrders(comparable.original, comparable.crossColor).slice(1, 3)
        .filter(order => !comparable.extraAttemptedSlots.includes(order[0]!))
    : [];

  async function compareSolution(sameOpening = false) {
    if (!comparable || loading || (sameOpening ? !sameOpeningOrder : comparable.alternative)) return;
    const source = { ...comparable, sameOpeningAttempted: comparable.sameOpeningAttempted || sameOpening };
    const options = { ...source.slots, openingFindResult: source.openingFindResult, lastLayer: source.lastLayer };
    if (!isVerifiedOpeningCandidate(source.original, source.initialState, source.crossColor, source.requestedOpening, options)) {
      setComparison({ ...source, error: t("solverCompare.invalid") });
      return;
    }
    const requested = sameOpening ? source.requestedOpening : alternativeOpening(source.original);
    const run = begin();
    // An explicit cancellation does not consume the one distinct F2L-order
    // attempt. Commit its attempted flag only with a current run's outcome;
    // stale worker results cannot remove the retry action or change ranking.
    setComparison({ ...comparable, error: "" });
    try {
      const request = ["state", source.initialState, source.crossColor, requested, source.slots,
        source.lastLayer, source.openingDepth, source.openingFindResult, source.directNodeBudget] as const;
      const alternate = sameOpening
        ? await solveInBrowser(...request, undefined, sameOpeningOrder!)
        : await solveInBrowser(...request);
      if (!run.current()) return;
      const valid = sameOpening
        ? isVerifiedSameOpeningCandidate(source.original, alternate, source.initialState, source.crossColor, requested, options, sameOpeningOrder!)
        : isVerifiedOpeningCandidate(alternate, source.initialState, source.crossColor, requested, options);
      const others = [sameOpening ? source.alternative : source.sameOpening, ...source.extraSameOpening.map(entry => entry.result)];
      if (!valid) {
        setComparison({ ...source, error: t(sameOpening ? "solverCompare.sameOpeningUnavailable" : "solverCompare.invalid") });
      } else if (others.some(other => other && sameSolutionSequence(other, alternate))) {
        setComparison({ ...source, error: t("solverCompare.identical") });
      } else {
        setComparison({ ...source, ...(sameOpening ? { sameOpening: alternate } : { alternative: alternate }), error: "" });
      }
    } catch (reason) {
      if (!run.current()) return;
      setComparison({ ...source, error: t(reason instanceof SolverTimeoutError ? "home.solverTimeout" : sameOpening ? "solverCompare.sameOpeningUnavailable" : "solverCompare.failed") });
    } finally {
      run.end();
    }
  }

  async function compareMoreSameOpening() {
    if (!comparable || loading || !moreOrders.length || moreSearchRef.current?.current()) return;
    const source = comparable;
    const options = { ...source.slots, openingFindResult: source.openingFindResult, lastLayer: source.lastLayer };
    const run = begin();
    const token = { current: run.current };
    moreSearchRef.current = token;
    const known = [source.original, source.alternative, source.sameOpening, ...source.extraSameOpening.map(entry => entry.result)]
      .filter((entry): entry is SolverResult => entry !== null);
    const sameOpeningKnown = [source.original, source.sameOpening, ...source.extraSameOpening.map(entry => entry.result)]
      .filter((entry): entry is SolverResult => entry !== null);
    const update = (fn: (prev: ComparisonRun) => ComparisonRun) =>
      setComparison(prev => prev?.original === source.original ? fn(prev) : prev);
    let found = 0, attempted = 0;
    update(prev => ({ ...prev, error: "" }));
    try {
      if (!isVerifiedOpeningCandidate(source.original, source.initialState, source.crossColor, source.requestedOpening, options)) {
        if (run.current()) update(prev => ({ ...prev, error: t("solverCompare.invalid") }));
        return;
      }
      for (const order of moreOrders) {
        if (!run.current()) return;
        const firstSlot = order[0]!;
        attempted++;
        update(prev => ({ ...prev, extraAttemptedSlots: prev.extraAttemptedSlots.includes(firstSlot)
          ? prev.extraAttemptedSlots : [...prev.extraAttemptedSlots, firstSlot] }));
        try {
          const next = await solveInBrowser("state", source.initialState, source.crossColor, source.requestedOpening,
            source.slots, source.lastLayer, source.openingDepth, source.openingFindResult, source.directNodeBudget, undefined, order);
          if (!run.current()) return;
          if (!isVerifiedSameOpeningOrderCandidate(source.original, next, source.initialState, source.crossColor,
            source.requestedOpening, options, order) || known.some(previous => sameSolutionSequence(previous, next))) continue;
          known.push(next);
          sameOpeningKnown.push(next);
          found++;
          update(prev => run.current() ? { ...prev, extraSameOpening: [...prev.extraSameOpening, { firstSlot, result: next }] } : prev);
        } catch (reason) {
          if (!run.current()) return;
          if (reason instanceof SolverCancelledError) {
            update(prev => ({ ...prev, error: t("home.solverCancelled") }));
            return;
          }
          // A failed/limited target has already been attempted; the next
          // unstarted target can still be tried within this explicit batch.
        }
      }
      // Keep the existing canonical requests and their cancellation contract.
      // One extra call is eligible only after all first targets were accepted,
      // within the exact standard Cross/Auto settings evaluated in the corpus.
      if (run.current() && found === attempted && source.requestedOpening === "cross" && source.lastLayer === "auto" &&
          !source.openingFindResult && source.openingDepth === 8 && source.directNodeBudget === 5000 &&
          !source.slots.preferredSlot && !source.slots.excludedSlots?.length &&
          sameOpeningKnown.length === sameOpeningSlotOrders(source.original, source.crossColor).length + 1) {
        const reference = rankDistinctCandidates(source.original, sameOpeningKnown.slice(1))[0]?.result;
        const order = reference ? secondTargetSlotOrder(reference, source.initialState, source.crossColor) : null;
        if (reference && order) {
          attempted++;
          try {
            const next = await solveInBrowser("state", source.initialState, source.crossColor, source.requestedOpening,
              source.slots, source.lastLayer, source.openingDepth, source.openingFindResult, source.directNodeBudget, undefined, order);
            if (!run.current()) return;
            if (isVerifiedSecondTargetCandidate(reference, next, source.initialState, source.crossColor, source.requestedOpening, options, order) &&
                !known.some(previous => sameSolutionSequence(previous, next))) {
              found++;
              update(prev => run.current() ? { ...prev, extraSameOpening: [...prev.extraSameOpening, { firstSlot: order[0]!, secondSlot: order[1]!, result: next }] } : prev);
            }
          } catch (reason) {
            if (!run.current()) return;
            if (reason instanceof SolverCancelledError) {
              update(prev => ({ ...prev, error: t("home.solverCancelled") }));
              return;
            }
            // No silent retry; all earlier verified candidates remain available.
          }
        }
      }
      if (run.current() && found !== attempted) update(prev => ({
        ...prev, error: t(found ? "solverCompare.morePartial" : "solverCompare.moreUnavailable", { found, attempted }),
      }));
    } finally {
      if (moreSearchRef.current === token) moreSearchRef.current = null;
      run.end();
    }
  }

  function followCandidate(candidate: SolverResult) {
    if (!comparable || loading || (!comparable.alternative && !comparable.sameOpening && !comparable.extraSameOpening.length) ||
      (candidate !== comparable.original && candidate !== comparable.alternative && candidate !== comparable.sameOpening &&
        !comparable.extraSameOpening.some(entry => candidate === entry.result))) return;
    setPlaying(false);
    setResult(candidate);
    resetToStart();
  }

  /** Phương pháp dùng bộ giải puzzle (Roux, FM...) dùng chung bước nhập với CFOP. */
  async function runPuzzleMethod() {
    if (mode === "state" && !stateValidation?.valid) {
      setError(stateValidation ? stateMessage(stateValidation, t, value) : t("home.validatingState"));
      return;
    }
    const run = begin();
    setPlaying(false);
    setError("");
    setSolverStatus(t("otherPuzzles.solving"));
    try {
      await new Promise<void>(resolve => {
        window.requestAnimationFrame(() => resolve());
        window.setTimeout(resolve, 50);
      });
      if (!run.current()) return;
      let found: PuzzleSolveResult;
      const puzzleId = method.puzzleId as OtherPuzzleId;
      if (mode === "state") {
        const model = await loadStateModel("3x3x3");
        const solved = await solveFromPainting(puzzleId, faceletsToPainting(model, value.trim()));
        found = {
          scramble: solved.setup,
          solution: solved.solution,
          moves: solved.solution ? solved.solution.split(" ").length : 0,
          ...(solved.phases ? { phases: solved.phases } : {}),
        };
      } else {
        found = await solveOtherPuzzle(puzzleId, value.trim());
      }
      if (!run.current()) return;
      setPuzzleResult(found);
      setResult(null);
      setBldResult(null);
      resetToStart();
      if (mode === "state") saveRecentState(value.trim(), crossColor);
      setStep("follow");
    } catch (reason) {
      if (!run.current()) return;
      const code = reason instanceof PuzzleSolveError ? reason.code : "solver-failed";
      setError(t(`otherPuzzles.error.${code}`));
    } finally {
      run.end();
    }
  }
  const solveNow = () => void (usesPuzzleEngine ? runPuzzleMethod() : runSolver());

  const usesOtherSolverNow = puzzleKind !== "333";
  useEffect(() => {
    if (!autoSolveShared.current) return;
    if (usesOtherSolverNow) {
      autoSolveShared.current = false;
      return;
    }
    if (mode === "state") {
      if (!stateValidation) return;
      if (!stateValidation.valid) {
        autoSolveShared.current = false;
        setStep("input");
        return;
      }
    }
    autoSolveShared.current = false;
    if (usesPuzzleEngine) void runPuzzleMethod();
    else void runSolver();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, stateValidation, usesOtherSolverNow]);

  const shareUrl = useMemo(() => {
    const origin = typeof window === "undefined" ? "" : publicOrigin();
    if (puzzleKind !== "333") {
      return otherShare ? buildShareUrl(origin, { kind: puzzleKind, scramble: otherShare }) : null;
    }
    if (usesPuzzleEngine) {
      return puzzleResult?.scramble
        ? buildShareUrl(origin, { kind: method.shareKind as ShareKind, scramble: puzzleResult.scramble })
        : null;
    }
    if (mode === "state")
      return stateValidation?.valid
        ? buildShareUrl(origin, { kind: solverKind, facelets: value.trim() })
        : null;
    return value.trim()
      ? buildShareUrl(origin, { kind: solverKind, scramble: value.trim() })
      : null;
  }, [method, puzzleResult, mode, otherShare, puzzleKind, solverKind, stateValidation, usesPuzzleEngine, value]);

  const cancelSolver = () => {
    if (stop()) setError(t("home.solverCancelled"));
  };

  const resetSolverOptions = () => {
    const defaults = resetDefaults();
    // Named CFOP phases describe the physical Cross of the original run.
    // Reorienting that result to a different Cross would mislabel phases,
    // even though replaying all the moves still solves the cube.
    if (method.engine !== "cfop" || defaults.crossColor === crossColor) return;
    stop();
    setResult(null);
    setComparison(null);
    setPlaying(false);
    resetToStart();
    setError("");
    setSolverStatus("");
  };

  const saveRecentState = (state: string, color: CrossColor) => {
    const next = rememberRecentState(recentStates, state, color, language);
    setRecentStates(next);
    writeRecentStates(next);
  };
  const loadRecentState = (item: RecentCubeState) => {
    stateHistory.current = { past: [], future: [] };
    setStateHistoryVersion(version => version + 1);
    setMode("state");
    setValue(item.state);
    setSavedState(item.state);
    setCrossColor(item.crossColor);
    setResult(null);
    setBldResult(null);
    setPuzzleResult(null);
    setCursor(0);
    setError("");
  };
  const removeRecentState = (id: string) => {
    const next = recentStates.filter(item => item.id !== id);
    setRecentStates(next);
    writeRecentStates(next);
  };
  // Every actual painted-state change makes the previous replay and its
  // comparisons invalid, including changes restored through Undo/Redo.
  const invalidatePaintedSolution = () => {
    stop();
    setResult(null);
    setComparison(null);
    setBldResult(null);
    setPuzzleResult(null);
    setCursor(0);
    setPlaying(false);
    setError("");
    setSolverStatus("");
  };
  const applyStateEdit = (next: string) => {
    const current = value.length === 54 ? value : SOLVED_STATE;
    if (next === current) return;
    stateHistory.current.past = [...stateHistory.current.past, current].slice(
      -80
    );
    stateHistory.current.future = [];
    setValue(next);
    setSavedState(next);
    setStateHistoryVersion(version => version + 1);
    invalidatePaintedSolution();
  };
  const undoStateEdit = () => {
    const previous = stateHistory.current.past.at(-1);
    if (!previous) return;
    const current = value.length === 54 ? value : SOLVED_STATE;
    stateHistory.current.past = stateHistory.current.past.slice(0, -1);
    stateHistory.current.future = [
      ...stateHistory.current.future,
      current,
    ].slice(-80);
    setValue(previous);
    setSavedState(previous);
    setStateHistoryVersion(version => version + 1);
    if (previous !== current) invalidatePaintedSolution();
  };
  const redoStateEdit = () => {
    const next = stateHistory.current.future.at(-1);
    if (!next) return;
    const current = value.length === 54 ? value : SOLVED_STATE;
    stateHistory.current.future = stateHistory.current.future.slice(0, -1);
    stateHistory.current.past = [...stateHistory.current.past, current].slice(
      -80
    );
    setValue(next);
    setSavedState(next);
    setStateHistoryVersion(version => version + 1);
    if (next !== current) invalidatePaintedSolution();
  };
  const switchInputMode = (next: SolverInputMode) => {
    if (next === mode) return;
    if (mode === "scramble") setSavedScramble(value);
    else setSavedState(value);
    setMode(next);
    setValue(next === "scramble" ? savedScramble : savedState);
    setResult(null);
    setBldResult(null);
    setPuzzleResult(null);
    setCursor(0);
    setPlaying(false);
    setError("");
  };
  const usesOtherSolver = puzzleKind !== "333";
  const scrambleOnly = puzzleKind !== "333" && Boolean(OTHER_PUZZLES[puzzleKind].scrambleOnly);
  // Giao diện riêng (BLD, khối khác) chỉ hiện sau màn chọn; màn chọn luôn là bước 1 của luồng chung.
  const legacy = (puzzleKind !== "333" || method.flow === "legacy") && step !== "choose";
  const selectMethod = (id: string) => {
    if (id === methodId) return;
    setMethodId(id);
    setResult(null);
    setBldResult(null);
    setPuzzleResult(null);
    setCursor(0);
    setPlaying(false);
    setError("");
  };
  // Chọn Roux thì dựng bảng sẵn trong worker, lúc bấm giải đỡ phải chờ; không đụng tới lần mở trang.
  useEffect(() => {
    if (method.puzzleId !== "333roux") return;
    void import("@/features/roux/lib/rouxEngine").then(engine => engine.prepareRouxSolver()).catch(() => {});
  }, [method]);
  const randomScramble = () => {
    const next = randomThreeByThreeScramble();
    setValue(next);
    setSavedScramble(next);
    setResult(null);
    setBldResult(null);
    setPuzzleResult(null);
    setCursor(0);
    setError("");
  };
  const applyCameraState = (state: string) => {
    stateHistory.current = { past: [], future: [] };
    setStateHistoryVersion(version => version + 1);
    setMode("state");
    setValue(state);
    setSavedState(state);
    setResult(null);
    setBldResult(null);
    setPuzzleResult(null);
    setCursor(0);
    setError("");
  };

  const hasResult = Boolean(result) || bldMoves.length > 0;
  // Điện thoại: ghi nhớ nằm dưới khối 3D, tạo xong thì cuộn tới để khỏi phải tìm.
  const memoRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Khối tô màu: thẻ ghi nhớ đã thay chỗ bảng tô ngay đầu trang, không cần cuộn tới.
    if (bldResult && mode === "state") window.scrollTo?.(0, 0);
    else if (bldResult && window.matchMedia?.("(max-width: 767px)").matches)
      memoRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }, [bldResult, mode]);
  const heldStage = useMemo(
    () =>
      result
        ? solutionStage(result.trace.map(step => step.move), crossColor)
        : null,
    [crossColor, result]
  );
  const stageMoves = heldStage?.moves ?? bldMoves;
  const stageSetup = heldStage
    ? heldStage.setup
    : mode === "scramble"
      ? savedScramble
      : "";
  const solutionTitle =
    solverKind === "bld"
      ? bldResult
        ? t("home.memoReady")
        : t("home.memoBuild")
      : activePhase
        ? simplePhase(activePhase.name, language)
        : t("home.solutionTitle");
    const bldCycleNote =
    language === "vi"
      ? "Khối xoay theo từng vòng 3 cạnh và góc (kèm parity, flip, twist). Công thức nào danh mục chưa có thì được tự tính bằng commutator, nên chuỗi này có thể khác công thức ở bảng Thực hiện."
      : "The cube plays every edge and corner 3-cycle (plus parity, flip, twist). Algorithms missing from the catalog are generated as commutators, so this sequence can differ from the Execution tab.";
  const solutionSubtitle =
    solverKind === "bld"
      ? bldResult
        ? bldMoves.length
          ? bldCycleNote
          : t("home.memoSeparated")
        : t("home.memoStudioOnly")
      : currentStep
        ? `${t("guide.move")}: ${currentStepLabel ?? currentStep.move}`
        : hasResult
          ? t("home.solutionReady")
          : t("guide.help");
  const solutionMove =
    solverKind === "bld"
      ? bldMoves[cursor - 1] ??
        (bldResult ? `${bldResult.analysis.edges.memo.length} / ${bldResult.analysis.corners.memo.length}` : "—")
      : (currentStepLabel ?? currentStep?.move ?? "—");

  const firstStepsBanner =
    solverKind !== "bld" && openingOutcome ? (
      <OpeningOutcomeBanner outcome={openingOutcome} telemetry={openingTelemetry} />
    ) : null;

  const goChoose = () => {
    setPuzzleKind("333");
    if (method.flow === "legacy") selectMethod(DEFAULT_SOLVE_METHOD_ID);
    setStep("choose");
  };
  const pickOther = (id: string) => {
    setPuzzleKind(id as Exclude<OtherPuzzleId, "333fm">);
    setStep("input");
  };
  const tryRandomCube = () => applyCameraState(scrambledState(randomThreeByThreeScramble()));
  const hasFollowResult = usesPuzzleEngine ? Boolean(puzzleResult) : Boolean(result);
  const followTotal = usesPuzzleEngine ? puzzleMoves.length : totalMoves;
  const phaseTitle = (name: string) => {
    const key = `phase.${name}`;
    const label = t(key);
    return label === key ? name : label;
  };
  const puzzleHasPhases = Boolean(puzzleResult?.phases?.some(phase => phase.moves.length > 0));
  const guideSteps = useMemo(
    () =>
      usesPuzzleEngine
        ? puzzleResult
          ? puzzleHasPhases
            ? phaseFollowSteps(puzzleResult.phases ?? [], phaseTitle)
            : chunkFollowSteps(puzzleMoves, (index, total) =>
                t("solverWizard.follow.group", { index, total })
              )
          : []
        : displayResult
          ? phaseFollowSteps(displayResult.phases, name => simplePhase(name, language))
          : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [usesPuzzleEngine, puzzleResult, puzzleHasPhases, puzzleMoves, displayResult, language, t]
  );
  const chunkedSummary =
    usesPuzzleEngine && !puzzleHasPhases
      ? t("solverWizard.follow.chunkedOf", { method: t(method.labelKey), count: puzzleMoves.length })
      : undefined;
  const activeGuide = activeFollowStep(guideSteps, cursor);
  const copyShortSolution = async () => {
    await copyText(puzzleResult?.solution ?? "");
  };
  const solveLabel = t("solverWizard.solve");
  const setupNotice =
    method.engine === "cfop" && result ? (
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm text-ink">
        {setupRotation ? <span className="font-semibold">{t("home.setupRotationLabel")}</span> : null}
        {setupRotation ? (
          <code className="rounded-md bg-surface px-2 py-0.5 font-mono font-semibold">
            {setupRotation}
          </code>
        ) : null}
        <span className="text-muted">
          {setupRotation
            ? t("home.setupRotationHint", { color: t(CROSS_COLOR_KEY[crossColor] ?? "") })
            : t("home.setupRotationNone", { color: t(CROSS_COLOR_KEY[crossColor] ?? "") })}
        </span>
      </div>
    ) : null;

  const inputStep = (
    <div className="flex flex-col gap-4">
      <ViewPicker
        groups={[
          viewGroup<SolverInputMode>(
            t("solverWizard.inputTabs"),
            mode,
            [
              { value: "state", label: t("solverWizard.tab.state") },
              { value: "scramble", label: t("solverWizard.tab.scramble") },
            ],
            switchInputMode
          ),
        ]}
        actions={
          mode === "state" && !phone ? (
            <Button type="button" variant="ghost" size="sm" disabled={loading} onClick={tryRandomCube}>
              {t("solverWizard.tryRandom")}
            </Button>
          ) : null
        }
      >
        {mode === "state" && phone
          ? close => (
              <OptionsGroup title={t("options.layout")}>
                <OptionsRow
                  label={t("options.title")}
                  onClick={() => {
                    close();
                    setInputMenuOpen(true);
                  }}
                />
              </OptionsGroup>
            )
          : undefined}
      </ViewPicker>
      <SolverInputPanel
        solverKind={solverKind}
        moveKeypad
        mode={mode}
        value={value}
        loading={loading}
        status={slow ? t("otherPuzzles.solvingLong") : solverStatus}
        error={error}
        stateValidation={stateValidation}
        recentStates={recentStates}
        solveLabel={solveLabel}
        stateHint={t("solverWizard.holdHint")}
        cameraProminent
        split
        compactMenu={
          phone
            ? {
                open: inputMenuOpen,
                onOpenChange: setInputMenuOpen,
                onTryRandom: tryRandomCube,
                onResetSolved: () => applyStateEdit(SOLVED_STATE),
              }
            : undefined
        }
        onValueChange={next => {
          if (next !== value) {
            setResult(null);
            setComparison(null);
            setCursor(0);
            setPlaying(false);
          }
          setValue(next);
          setSavedScramble(next);
          setBldResult(null);
          setPuzzleResult(null);
        }}
        statePainter={
          <FaceletStatePainter
            value={value}
            onChange={applyStateEdit}
            canUndo={stateHistory.current.past.length > 0}
            canRedo={stateHistory.current.future.length > 0}
            onUndo={undoStateEdit}
            onRedo={redoStateEdit}
            disabled={loading}
            compact={phone}
          />
        }
        onStateEdit={applyStateEdit}
        onRandomScramble={randomScramble}
        onSolve={solveNow}
        onCancel={cancelSolver}
        onSelectRecentState={loadRecentState}
        onRemoveRecentState={removeRecentState}
        onCameraState={state => applyCameraState(wcaStateToStudio(state))}
        stateExtras={<SmartCubeStateButton disabled={loading} onState={state => applyCameraState(wcaStateToStudio(state))} asRow={phone} />}
        onResetDefaults={resetSolverOptions}
        advancedOptions={
          method.engine === "cfop" && opening !== "cross" && opening !== "xxxxcross" ? (
            <SolverF2LOptions
              preferredSlot={preferredSlot}
              excludedSlots={excludedSlots}
              onPreferredSlotChange={setPreferredSlot}
              onExcludedSlotsChange={setExcludedSlots}
            />
          ) : null
        }
      />
    </div>
  );

  const followStep = !hasFollowResult ? (
    <div className="flex flex-col items-start gap-4 rounded-card bg-surface p-6 sm:p-8" role="status" aria-live="polite">
      {loading ? (
        <>
          <Spinner className="size-6 text-primary" />
          <strong>{slow ? t("otherPuzzles.solvingLong") : t("solverWizard.follow.loading")}</strong>
          {slow ? null : <p className="mb-0 text-muted">{t("solverWizard.follow.loadingHint")}</p>}
          <Button type="button" variant="danger" size="md" onClick={cancelSolver}>
            {t("home.cancelSolver")}
          </Button>
        </>
      ) : (
        <>
          {error ? (
            <StatusFeedback tone="danger" title={t("home.solverFailed")} action={<ReportProblemLink context="solver" />}>
              {error}
            </StatusFeedback>
          ) : null}
          <Button type="button" variant="primary" size="md" onClick={() => setStep("input")}>
            {t("solverWizard.step.input")}
          </Button>
        </>
      )}
    </div>
  ) : guideSteps.length === 0 ? (
    // Khối đã giải sẵn (thường là bấm Giải khi chưa tô gì): không hiện khung khối trống, chỉ đường quay lại tô.
    <section className="mx-auto flex max-w-xl flex-col items-start gap-3 rounded-card bg-surface p-5 sm:p-8">
      <h2 className="mb-0 text-xl font-semibold tracking-tight text-ink">
        {t("solverWizard.follow.alreadySolved")}
      </h2>
      {mode === "state" ? (
        <p className="mb-0 text-muted">{t("solverWizard.follow.alreadySolvedHint")}</p>
      ) : null}
      <Button type="button" variant="primary" size="md" onClick={() => setStep("input")}>
        {t(mode === "state" ? "solverWizard.follow.paintAgain" : "solverWizard.follow.again")}
      </Button>
    </section>
  ) : (
    <div data-follow className="grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] items-start gap-6 short:sm:gap-3">
      {/* Hai cột 5:7 trên máy tính và điện thoại ngang đủ rộng: lời giải rộng hơn,
          khối luôn ở cùng màn hình khi cuộn tới các nước/điều khiển bên phải. */}
      <div data-follow-stage className="order-1 col-span-12 min-w-0 lg:sticky lg:top-20 desk:!top-2 lg:col-span-5 short:sm:sticky short:sm:!top-2 short:sm:col-span-5">
        <SolverSolutionPanel
          view="3d"
          onViewChange={() => undefined}
          hideViewSwitch
          hideStepButtons={phone}
          compactLandscape
          title={usesPuzzleEngine ? t(method.labelKey) : solutionTitle}
          subtitle={
            usesPuzzleEngine
              ? puzzleMoves[cursor - 1]
                ? `${t("guide.move")}: ${puzzleMoves[cursor - 1]}`
                : t("home.solutionReady")
              : solutionSubtitle
          }
          eyebrow={`${t("guide.moveCounter")} · ${String(cursor).padStart(2, "0")} / ${String(followTotal).padStart(2, "0")}`}
          move={usesPuzzleEngine ? (puzzleMoves[cursor - 1] ?? "—") : solutionMove}
          moveLabel={t("guide.move")}
          turnCount={followTotal}
          hasResult
          cursor={cursor}
          playing={playing}
          playbackSpeed={playbackSpeed}
          onTogglePlay={() => {
            setPlaying(value => !value);
          }}
          onStep={delta => selectCursor(cursor + delta, "step")}
          onReset={() => selectCursor(0, "reset")}
          onSeek={next => selectCursor(next, "seek")}
          onPlaybackSpeedChange={setPlaybackSpeed}
          phases={usesPuzzleEngine || !result ? undefined : result.phases}
          footer={usesPuzzleEngine || phone ? null : firstStepsBanner}
        >
          <SolutionStage
            eventId="333"
            puzzle="3x3x3"
            setup={usesPuzzleEngine ? (puzzleResult?.scramble ?? "") : stageSetup}
            moves={usesPuzzleEngine ? puzzleMoves : stageMoves}
            cursor={cursor}
            direction={cubeMotion.direction}
            motionId={cubeMotion.id}
            speed={playbackSpeed}
            language={language}
            placeholder={t("home.stagePlaceholder")}
            compactOnDesk
            compactOnPhone
          />
        </SolverSolutionPanel>
        {method.engine === "cfop" && lastLayerTelemetry && !phone ? (
          <div className="max-sm:hidden lg:hidden">
            <LastLayerOutcomeBanner telemetry={lastLayerTelemetry} />
          </div>
        ) : null}
      </div>
      <div data-follow-guide className="order-2 col-span-12 flex min-w-0 flex-col gap-4 lg:col-span-7 short:sm:col-span-7 short:sm:gap-2">
        {/* Máy tính: dòng tầng cuối nằm ở cột lời giải để cột khối không dài quá màn hình. */}
        {method.engine === "cfop" && lastLayerTelemetry && !phone ? (
          <div className="max-lg:hidden">
            <LastLayerOutcomeBanner telemetry={lastLayerTelemetry} />
          </div>
        ) : null}
        <SolverFollowGuide
          steps={guideSteps}
          activeIndex={activeGuide}
          cursor={cursor}
          total={followTotal}
          chunkedSummary={chunkedSummary}
          onSeek={next => selectCursor(next, "seek")}
          onStep={delta => selectCursor(cursor + delta, "step")}
          onRestart={() => setStep("input")}
          notice={setupNotice}
        >
          {phone && !usesPuzzleEngine ? firstStepsBanner : null}
          {phone && method.engine === "cfop" && lastLayerTelemetry ? (
            <LastLayerOutcomeBanner telemetry={lastLayerTelemetry} />
          ) : null}
          <SolverDetails summary={t("solverWizard.follow.all")}>
            {usesPuzzleEngine ? (
              <div className="flex flex-col gap-3" data-testid="full-solution">
                {guideSteps.map(step => (
                  <div key={step.key} className="flex flex-col gap-1">
                    <p className="mb-0 text-sm font-semibold text-ink">
                      {step.title}{" "}
                      <span className="font-normal text-muted">
                        · {step.moves.length} {t("home.turnsUnit")}
                      </span>
                    </p>
                    <p className="mb-0 font-mono text-sm break-words text-ink">
                      {step.moves.join(" ")}
                    </p>
                  </div>
                ))}
                <div>
                  <Button type="button" variant="soft" size="sm" onClick={() => void copyShortSolution()}>
                    {t("otherPuzzles.copy")}
                  </Button>
                </div>
              </div>
            ) : displayResult ? (
              <CfopReport
                showAllInitially
                result={displayResult}
                setupRotation={setupRotation}
                crossColor={crossColor}
                language={language}
                activePhase={activePhase?.name ?? null}
                cursor={cursor}
                onSelectPhase={phase => selectCursor(phase.end, "phase")}
                onSelectMove={moveIndex => selectCursor(moveIndex, "seek")}
              />
            ) : null}
          </SolverDetails>
          <div className="flex flex-wrap items-center gap-2">
            <ShareLinkButton url={shareUrl} />
            <CopySolutionButton
              getText={() => formatStepsText(guideSteps, language, method.engine === "cfop" ? setupRotation : undefined)}
            />
          </div>
        </SolverFollowGuide>
        {method.engine === "cfop" && comparable && result ? (
          <SolutionComparison
            original={comparable.original}
            crossColor={comparable.crossColor}
            alternative={comparable.alternative}
            sameOpening={comparable.sameOpening}
            canCompareSameOpening={sameOpeningOrder !== null}
            onCompareSameOpening={() => void compareSolution(true)}
            extraSameOpening={comparable.extraSameOpening}
            canCompareMoreSameOpening={moreOrders.length > 0}
            onCompareMoreSameOpening={() => void compareMoreSameOpening()}
            current={result}
            loading={loading}
            slow={slow}
            error={comparable.error}
            onCompare={() => void compareSolution()}
            onCancel={() => {
              if (stop()) {
                moreSearchRef.current = null;
                setComparison(prev => prev?.original === comparable.original ? { ...prev, error: t("home.solverCancelled") } : prev);
              }
            }}
            onFollow={followCandidate}
          />
        ) : null}
        {method.engine === "cfop" && comparable && result ? (
          <UserSolutionComparison
            key={`user-solution:${comparable.initialState}:${comparable.crossColor}`}
            reference={result}
            initialState={comparable.initialState}
            crossColor={comparable.crossColor}
          />
        ) : null}
        {method.engine === "cfop" && comparable && result ? (
          <RotationFreeNotation
            key={`rotation-free:${comparable.initialState}:${comparable.crossColor}`}
            reference={result}
            initialState={comparable.initialState}
            crossColor={comparable.crossColor}
          />
        ) : null}
      </div>
    </div>
  );

  const wizardHeader = (
    <section className="mb-5 mt-2 sm:mb-8 desk:mb-4 desk:mt-0">
      <div className="flex flex-col items-center gap-5 text-center sm:gap-7">
        <h1 className="sr-only">{t("home.title.solve")}</h1>
        <SolverWizardStepper
          step={step}
          canFollow={hasFollowResult}
          onStepChange={next => {
            if (next === "follow" && !hasFollowResult) return;
            setStep(next);
          }}
        />
      </div>
    </section>
  );
  const wizardBody =
    step === "choose" ? (
      <SolverChooseStep
        recommendedId={recommendedId}
        methods={SOLVE_METHODS}
        selectedId={methodId}
        onSelect={selectMethod}
        otherOptions={OTHER_PUZZLE_IDS.filter(id => !isMethodPuzzle(id)).map(id => ({
          id,
          label: t(OTHER_PUZZLES[id].labelKey),
        }))}
        onPickOther={pickOther}
        onContinue={() => setStep("input")}
      />
    ) : step === "input" ? (
      inputStep
    ) : (
      followStep
    );

  // Ghi nhớ BLD 3×3: đầu trang gọn, khung tô màu là phần chính.
  const bldPage = solverKind === "bld" && puzzleKind === "333";

  const memoOnly = bldPage && mode === "state" && Boolean(bldResult);

  return (
    <div className={pageGutterClass(!legacy && step === "follow" && hasFollowResult ? "wide" : "default", "pb-24 max-md:pb-2 lg:pb-12")}>
      {legacy ? (
        <div className={cn(bldPage && "lg:mt-8 lg:grid lg:grid-cols-[20rem_minmax(0,34rem)] lg:items-start lg:justify-center lg:gap-10")}>
      <section className={cn("my-8 short:my-2", bldPage && "max-lg:my-3 lg:my-0")}>
        <div className="flex flex-col gap-5">
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="ghost" size="sm" className="-ml-3" onClick={goChoose}>
                ← {t("solverWizard.backToChoose")}
              </Button>
              <ShareLinkButton url={shareUrl} />
            </div>
            <h1 className={cn("mb-2 text-3xl font-semibold tracking-tight sm:text-4xl short:!text-2xl", bldPage && "max-lg:sr-only")}>
              {solverKind === "bld" && puzzleKind === "333"
                ? t("home.title.bld")
                : t("home.title.solve")}
            </h1>
            <p className={cn("mb-0 text-muted short:hidden", bldPage && "max-lg:hidden")}>
              {puzzleKind !== "333"
                ? t("home.description.solve")
                : solverKind === "bld"
                ? t("home.description.bld")
                : mode === "state"
                  ? t("home.description.state")
                  : t("home.description.solve")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <PuzzleKindPicker
              value={puzzleKind === "333" ? (method.choice as SolveChoice) : puzzleKind}
              onChange={(next: SolveChoice) => {
                const picked = solveMethodByChoice(next);
                if (picked) {
                  setPuzzleKind("333");
                  selectMethod(picked.id);
                  if (picked.flow === "wizard") setStep("input");
                } else setPuzzleKind(next as Exclude<OtherPuzzleId, "333fm">);
              }}
            />
            <SolverToolbar
              hideKind
              hideMode={scrambleOnly}
              solverKind={solverKind}
              onSolverKindChange={() => undefined}
              mode={usesOtherSolver ? otherMode : mode}
              onModeChange={usesOtherSolver ? setOtherMode : switchInputMode}
              loading={loading}
              status={slow ? t("otherPuzzles.solvingLong") : solverStatus}
            />
          </div>
        </div>
      </section>

      {usesOtherSolver ? (
        <OtherPuzzleSolver
          key={puzzleKind}
          puzzle={puzzleKind}
          mode={scrambleOnly ? "scramble" : otherMode}
          initialScramble={shared?.scramble ?? ""}
          autoSolve={Boolean(shared?.scramble)}
          onShareScramble={setOtherShare}
        />
      ) : (
      <div className={cn("grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] gap-6 items-start", bldPage && "lg:mt-0")}>
        <div className={cn("col-span-12 flex flex-col gap-6", !bldPage && "xl:col-span-8 xl:only:col-start-3", memoOnly && "hidden")}>
          <SolverInputPanel
            focused={bldPage}
            solverKind={solverKind}
            moveKeypad
            mode={mode}
            value={value}
            loading={loading}
            status={slow ? t("otherPuzzles.solvingLong") : solverStatus}
            error={error}
            stateValidation={stateValidation}
            recentStates={recentStates}
            onValueChange={next => {
              setValue(next);
              setSavedScramble(next);
              setBldResult(null);
              setPuzzleResult(null);
            }}
            statePainter={
              <FaceletStatePainter
                value={value}
                onChange={applyStateEdit}
                canUndo={stateHistory.current.past.length > 0}
                canRedo={stateHistory.current.future.length > 0}
                onUndo={undoStateEdit}
                onRedo={redoStateEdit}
                disabled={loading}
              />
            }
            onStateEdit={applyStateEdit}
            onRandomScramble={randomScramble}
            onSolve={() => void runSolver()}
            onCancel={cancelSolver}
            onSelectRecentState={loadRecentState}
            onRemoveRecentState={removeRecentState}
            onCameraState={state => applyCameraState(wcaStateToStudio(state))}
            stateExtras={
              <SmartCubeStateButton disabled={loading} onState={state => applyCameraState(wcaStateToStudio(state))} />
            }
            onResetDefaults={resetSolverOptions}
            advancedOptions={
              opening !== "cross" && opening !== "xxxxcross" ? (
                <SolverF2LOptions
                  preferredSlot={preferredSlot}
                  excludedSlots={excludedSlots}
                  onPreferredSlotChange={setPreferredSlot}
                  onExcludedSlotsChange={setExcludedSlots}
                />
              ) : null
            }
          />

          {/* Tô màu thì chưa có gì để diễn cho tới khi giải được; ghi nhớ BLD từ khối tô màu không có phát lại. */}
          {mode === "state" && !hasResult && !puzzleResult ? null : (
          <div>
            <SolverSolutionPanel
              emptyHint={solverKind === "bld" ? t("home.bldPrompt") : undefined}
              view="3d"
              onViewChange={() => undefined}
              hideViewSwitch
              title={solutionTitle}
              subtitle={solutionSubtitle}
              eyebrow={
                solverKind === "bld" && !bldMoves.length
                  ? language === "vi"
                    ? "3-STYLE · GHI NHỚ"
                    : "3-STYLE · MEMO"
                  : hasResult
                    ? `${t("guide.moveCounter")} · ${String(cursor).padStart(2, "0")} / ${String(totalMoves).padStart(2, "0")}`
                    : undefined
              }
              move={solutionMove}
              moveLabel={
                solverKind === "bld" && !bldMoves.length ? t("home.edgesCorners") : t("guide.move")
              }
              turnCount={totalMoves}
              hasResult={hasResult}
              cursor={cursor}
              playing={playing}
              playbackSpeed={playbackSpeed}
              onTogglePlay={() => setPlaying(value => !value)}
              onStep={delta => selectCursor(cursor + delta, "step")}
              onReset={() => selectCursor(0, "reset")}
              onSeek={next => selectCursor(next, "seek")}
              onPlaybackSpeedChange={setPlaybackSpeed}
              phases={solverKind === "bld" || !result ? undefined : result.phases}
              footer={firstStepsBanner}
            >
              <SolutionStage
                eventId="333"
                puzzle="3x3x3"
                setup={stageSetup}
                moves={stageMoves}
                nativeColors={!result}
                cursor={cursor}
                direction={cubeMotion.direction}
                motionId={cubeMotion.id}
                speed={playbackSpeed}
                language={language}
                placeholder={t("home.stagePlaceholder")}
              />
            </SolverSolutionPanel>
            {solverKind !== "bld" && lastLayerTelemetry ? (
              <LastLayerOutcomeBanner telemetry={lastLayerTelemetry} />
            ) : null}
          </div>
          )}
        </div>

        <SolverSolutionSidebar
          wide={bldPage}
          actions={
            memoOnly ? (
              <Button type="button" variant="soft" size="sm" onClick={() => setBldResult(null)}>
                {t("home.editCube")}
              </Button>
            ) : null
          }
        >
          {solverKind === "bld" && bldResult ? (
            <div ref={memoRef} className="scroll-mt-4">
              <BldReport
                result={bldResult}
                language={language}
                profile={bldProfile}
                onProfile={setBldProfile}
              />
            </div>
          ) : result ? (
            <>
            <CfopReport
              result={displayResult ?? result}
              setupRotation={setupRotation}
              crossColor={crossColor}
              language={language}
              activePhase={activePhase?.name ?? null}
              cursor={cursor}
              onSelectPhase={phase => selectCursor(phase.end, "phase")}
              onSelectMove={moveIndex => selectCursor(moveIndex, "seek")}
            />
            </>
          ) : null}
        </SolverSolutionSidebar>
      </div>
      )}
        </div>
      ) : (
        <>
          {wizardHeader}
          {wizardBody}
        </>
      )}
    </div>
  );
}
