import { useCallback, useEffect, useRef, useState } from "react";
import type { KPattern } from "cubing/kpuzzle";
import {
  kpatternToFacelets,
  getSolvedPattern,
  patternFromAlg,
} from "./lib/kpatternFacelets";
import { detectCompletedPhases } from "./lib/phaseDetect";
import { deriveMarks, marksToSplits } from "./lib/solveMarks";
import type { SolvePhaseSplit } from "@/lib/solveHistory";
import {
  BluetoothTimerError,
  type BluetoothTimerErrorKey,
} from "./lib/bluetoothTimer";
import {
  connectSmartCube,
  type SmartCubeKind,
  connectSmartCubeUnsupportedReason,
  isSmartCubeSupported,
  type SmartCubeHandle,
} from "./lib/smartCube";

export type SmartCubeStatus =
  | "unsupported"
  | "idle"
  | "connecting"
  | "connected"
  | "lost"
  | "error";

export const BATTERY_POLL_MS = 30_000;
export const LOW_BATTERY_PERCENT = 20;
const MAX_MISSED_POLLS = 2;

export type SmartCubeResync = "synced" | "unchanged" | "busy" | "failed";

export type SmartCubePhase = "idle" | "ready" | "solving" | "completed";

export type SmartCubeSolveResult = {
  moves: string[];
  moveTimes: number[];
  elapsedMs: number;
  phaseSplits: SolvePhaseSplit[];
};

export type SmartCubeOptions = {
  enabled: boolean;
  targetScramble: string;
  onSolveComplete?: (result: SmartCubeSolveResult) => void;
};

export type SmartCube = {
  status: SmartCubeStatus;
  cubeName: string | null;
  batteryPercent: number | null;
  errorKey: BluetoothTimerErrorKey | null;
  phase: SmartCubePhase;
  state: string | null;
  moves: string[];
  tps: number | null;
  movesCount: number;
  lowBattery: boolean;
  connect: (kind?: SmartCubeKind) => Promise<void>;
  disconnect: () => void;
  /** Re-reads the real cube state and replaces the tracked one when they differ (a lost move packet). */
  resync: () => Promise<SmartCubeResync>;
};

async function targetPatternOf(scramble: string): Promise<KPattern | null> {
  try {
    return await patternFromAlg(scramble);
  } catch {
    return null;
  }
}

export function useSmartCube({
  enabled,
  targetScramble,
  onSolveComplete,
}: SmartCubeOptions): SmartCube {
  const [status, setStatus] = useState<SmartCubeStatus>(() =>
    connectSmartCubeUnsupportedReason(),
  );
  const [cubeName, setCubeName] = useState<string | null>(null);
  const [batteryPercent, setBatteryPercent] = useState<number | null>(null);
  const [errorKey, setErrorKey] = useState<BluetoothTimerErrorKey | null>(
    null,
  );
  const [phase, setPhase] = useState<SmartCubePhase>("idle");
  const [state, setState] = useState<string | null>(null);
  const [moves, setMoves] = useState<string[]>([]);
  const [tps, setTps] = useState<number | null>(null);

  const cubeRef = useRef<SmartCubeHandle | null>(null);
  const connectionEpoch = useRef(0);
  const attemptEpoch = useRef(0);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const mountedRef = useRef(true);
  const currentRef = useRef<KPattern | null>(null);
  const solvedRef = useRef<KPattern | null>(null);
  const targetRef = useRef<{ scramble: string; pattern: KPattern | null } | null>(null);
  const targetScrambleRef = useRef(targetScramble);
  targetScrambleRef.current = targetScramble;
  const phaseRef = useRef<SmartCubePhase>("idle");
  const movesRef = useRef<string[]>([]);
  const moveAtRef = useRef<number[]>([]);
  const startedAtRef = useRef<number | null>(null);
  const marksRef = useRef<
    Partial<Record<"cross" | "f2l" | "oll", { at: number; moves: number }>>
  >({});
  const onSolveCompleteRef = useRef(onSolveComplete);
  onSolveCompleteRef.current = onSolveComplete;

  const publishPhase = useCallback((next: SmartCubePhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  // A disconnected/resynced stream is not the continuation of a timed solve.
  const resetAttempt = useCallback(() => {
    attemptEpoch.current += 1;
    movesRef.current = [];
    moveAtRef.current = [];
    startedAtRef.current = null;
    marksRef.current = {};
    publishPhase("idle");
    setMoves([]);
    setTps(null);
  }, [publishPhase]);

  const publishProgress = useCallback(() => {
    setState(currentRef.current ? kpatternToFacelets(currentRef.current) : null);
    setMoves([...movesRef.current]);
    const started = startedAtRef.current;
    setTps(
      started === null || movesRef.current.length === 0
        ? null
        : movesRef.current.length / ((performance.now() - started) / 1000),
    );
  }, []);

  // Evaluate each notification before the transport can deliver another move.
  // Awaiting the solved pattern here would mix an old pattern with newer moves.
  const evaluateProgress = useCallback(() => {
    const current = currentRef.current;
    const solved = solvedRef.current;
    if (!mountedRef.current || !current || !solved || !cubeRef.current || !enabledRef.current) return;
    const target = targetRef.current;
    if (!target || target.scramble !== targetScrambleRef.current) return;
    const isSolved = current.isIdentical(solved);
    const isTarget = target.pattern ? current.isIdentical(target.pattern) : false;

    if (phaseRef.current === "completed") {
      if (!isSolved) {
        marksRef.current = {};
        publishPhase("idle");
      }
      return;
    }
    if (isSolved) {
      if (phaseRef.current === "solving" || phaseRef.current === "ready") {
        publishPhase("completed");
        const started = startedAtRef.current;
        const endAt = moveAtRef.current.at(-1) ?? performance.now();
        const start = started ?? endAt;
        const moveTimes = moveAtRef.current.map(at =>
          Math.max(0, Math.round(at - start)),
        );
        const moves = [...movesRef.current];
        // Smart cube báo nước theo khung cố định và có thể có xoay cả khối; tính
        // lại mốc từ chính chuỗi nước để nhận đúng cả cross không ở D.
        const derived = deriveMarks(targetScrambleRef.current, moves);
        const phaseSplits: SolvePhaseSplit[] = derived
          ? marksToSplits(derived, moveTimes)
          : (() => {
              const marks = marksRef.current;
              const crossMark =
                marks.cross ?? marks.f2l ?? marks.oll ?? { at: start, moves: 0 };
              const f2lMark =
                marks.f2l ?? marks.oll ?? {
                  at: endAt,
                  moves: moves.length,
                };
              const ollMark =
                marks.oll ?? { at: endAt, moves: moves.length };
              return [
                {
                  phase: "Cross",
                  markedAtMs: crossMark.at - start,
                  elapsedMs: crossMark.at - start,
                },
                {
                  phase: "F2L",
                  markedAtMs: f2lMark.at - start,
                  elapsedMs: f2lMark.at - crossMark.at,
                },
                {
                  phase: "OLL",
                  markedAtMs: ollMark.at - start,
                  elapsedMs: ollMark.at - f2lMark.at,
                },
                {
                  phase: "PLL",
                  markedAtMs: endAt - start,
                  elapsedMs: endAt - ollMark.at,
                },
              ];
            })();
        onSolveCompleteRef.current?.({
          moves,
          moveTimes,
          elapsedMs: endAt - start,
          phaseSplits,
        });
      }
      return;
    }
    if (phaseRef.current === "idle") {
      if (isTarget) {
        publishPhase("ready");
        movesRef.current = [];
        moveAtRef.current = [];
        startedAtRef.current = null;
        setMoves([]);
        setTps(null);
      }
      return;
    }
    if (phaseRef.current === "ready" && !isTarget) {
      publishPhase("solving");
      const first = Math.max(0, movesRef.current.length - 1);
      movesRef.current = movesRef.current.slice(first);
      moveAtRef.current = moveAtRef.current.slice(first);
      startedAtRef.current = moveAtRef.current[0] ?? performance.now();
      marksRef.current = {};
      setMoves([...movesRef.current]);
    }
  }, [publishPhase]);

  useEffect(
    () => {
      mountedRef.current = true;
      return () => {
        mountedRef.current = false;
        connectionEpoch.current += 1;
        attemptEpoch.current += 1;
        const cube = cubeRef.current;
        cubeRef.current = null;
        try {
          cube?.stopTrackingMoves?.();
          cube?.disconnect();
        } catch {
        }
      };
    },
    [],
  );

  useEffect(() => {
    targetRef.current = null;
    resetAttempt();

    let stale = false;
    void (async () => {
      const pattern = enabled ? await targetPatternOf(targetScramble) : null;
      if (stale || !mountedRef.current) return;
      targetRef.current = { scramble: targetScramble, pattern };
      void evaluateProgress();
    })();

    return () => {
      stale = true;
    };
  }, [targetScramble, enabled, evaluateProgress, resetAttempt]);

  const markLostRef = useRef<() => void>(() => undefined);

  const connect = useCallback(async (kind: SmartCubeKind = "standard") => {
    if (!isSmartCubeSupported()) {
      setStatus("unsupported");
      return;
    }
    const request = ++connectionEpoch.current;
    const previous = cubeRef.current;
    cubeRef.current = null;
    currentRef.current = null;
    resetAttempt();
    setState(null);
    try {
      previous?.stopTrackingMoves?.();
      previous?.disconnect();
    } catch {
    }
    setStatus("connecting");
    setErrorKey(null);
    try {
      const cube = await connectSmartCube(kind);
      if (!mountedRef.current || connectionEpoch.current !== request) {
        try {
          cube.stopTrackingMoves?.();
          cube.disconnect();
        } catch {
        }
        return;
      }

      cubeRef.current = cube;
      cube.onDisconnect?.(() => {
        if (cubeRef.current === cube) markLostRef.current();
      });

      let current: KPattern | null = null;
      for (let attempt = 0; attempt < 3 && !current; attempt += 1) {
        try {
          current = await cube.getPattern();
        } catch {
          current = null;
          if (attempt < 2) {
            await new Promise(resolve => setTimeout(resolve, 200));
          }
        }
      }
      if (!mountedRef.current || cubeRef.current !== cube || connectionEpoch.current !== request) return;
      if (!current) {
        const deadCube = cubeRef.current;
        cubeRef.current = null;
        try {
          deadCube?.stopTrackingMoves?.();
          deadCube?.disconnect();
        } catch {
        }
        setCubeName(null);
        setStatus("error");
        setErrorKey("failed");
        return;
      }
      // Load the real solved pattern before accepting synchronous move batches.
      const solved = await getSolvedPattern();
      if (!mountedRef.current || cubeRef.current !== cube || connectionEpoch.current !== request) return;
      solvedRef.current = solved;
      currentRef.current = current;
      setState(kpatternToFacelets(current));

      try {
        const raw = await cube.getBattery?.();
        if (!mountedRef.current || cubeRef.current !== cube || connectionEpoch.current !== request) return;
        setBatteryPercent(
          typeof raw === "number"
            ? Math.max(0, Math.min(100, Math.round(raw)))
            : null,
        );
      } catch {
        if (!mountedRef.current || cubeRef.current !== cube || connectionEpoch.current !== request) return;
        setBatteryPercent(null);
      }

      setCubeName(cube.name() ?? "Smart Cube");
      setStatus("connected");

      cube.addAlgLeafListener(event => {
        if (!mountedRef.current || cubeRef.current !== cube || connectionEpoch.current !== request || !currentRef.current) return;
        const move = event.latestAlgLeaf as { quantum?: unknown };
        if (!move || typeof move !== "object" || move.quantum === undefined)
          return;
        try {
          currentRef.current = currentRef.current
            ? currentRef.current.applyMove(move as never)
            : null;
        } catch {
          // A failed move application breaks the continuity of the stream.
          // Require a fresh pattern read before another timed attempt.
          currentRef.current = null;
          resetAttempt();
          setState(null);
          return;
        }
        const now = performance.now();
        movesRef.current = [...movesRef.current, move.toString()];
        moveAtRef.current = [...moveAtRef.current, now];
        if (currentRef.current && phaseRef.current === "solving") {
          const facelets = kpatternToFacelets(currentRef.current);
          const done = detectCompletedPhases(facelets);
          if (!marksRef.current.cross && done.cross)
            marksRef.current.cross = { at: now, moves: movesRef.current.length };
          if (!marksRef.current.f2l && done.f2l)
            marksRef.current.f2l = { at: now, moves: movesRef.current.length };
          if (!marksRef.current.oll && done.oll)
            marksRef.current.oll = { at: now, moves: movesRef.current.length };
        }
        publishProgress();
        void evaluateProgress();
      });

      void evaluateProgress();
    } catch (error) {
      if (!mountedRef.current || connectionEpoch.current !== request) return;
      cubeRef.current = null;
      currentRef.current = null;
      resetAttempt();
      setState(null);
      setCubeName(null);
      setStatus("error");
      setErrorKey(
        error instanceof BluetoothTimerError ? error.key : "failed",
      );
    }
  }, [evaluateProgress, publishProgress, resetAttempt]);

  const markLost = useCallback(() => {
    const cube = cubeRef.current;
    cubeRef.current = null;
    connectionEpoch.current += 1;
    currentRef.current = null;
    resetAttempt();
    setState(null);
    try {
      cube?.stopTrackingMoves?.();
      cube?.disconnect();
    } catch {
    }
    setBatteryPercent(null);
    setStatus("lost");
  }, [resetAttempt]);

  markLostRef.current = markLost;

  // A cube that walked out of range or switched itself off sends no event, so ask it
  // for its battery on a timer: that refreshes the level and reveals a dead link.
  useEffect(() => {
    if (status !== "connected") return;
    let missed = 0;
    const id = window.setInterval(() => {
      const cube = cubeRef.current;
      if (!cube || phaseRef.current === "solving") return;
      const probe = cube.getBattery ? cube.getBattery() : cube.getPattern().then(() => undefined);
      probe.then(
        raw => {
          if (cubeRef.current !== cube) return;
          missed = 0;
          if (typeof raw === "number" && mountedRef.current)
            setBatteryPercent(Math.max(0, Math.min(100, Math.round(raw))));
        },
        () => {
          if (cubeRef.current !== cube) return;
          missed += 1;
          if (missed >= MAX_MISSED_POLLS && mountedRef.current) markLost();
        },
      );
    }, BATTERY_POLL_MS);
    return () => window.clearInterval(id);
  }, [status, markLost]);

  const resync = useCallback(async (): Promise<SmartCubeResync> => {
    const cube = cubeRef.current;
    if (!cube) return "failed";
    const isSolving = () => phaseRef.current === "solving";
    if (isSolving()) return "busy";
    const epoch = attemptEpoch.current;
    try {
      const actual = await cube.getPattern();
      if (!mountedRef.current || cubeRef.current !== cube || attemptEpoch.current !== epoch) return "failed";
      if (isSolving()) return "busy";
      if (currentRef.current?.isIdentical(actual)) return "unchanged";
      resetAttempt();
      currentRef.current = actual;
      setState(kpatternToFacelets(actual));
      void evaluateProgress();
      return "synced";
    } catch {
      return "failed";
    }
  }, [evaluateProgress, resetAttempt]);

  const disconnect = useCallback(() => {
    const cube = cubeRef.current;
    cubeRef.current = null;
    connectionEpoch.current += 1;
    resetAttempt();
    try {
      cube?.stopTrackingMoves?.();
      cube?.disconnect();
    } catch {
    }
    currentRef.current = null;
    setCubeName(null);
    setBatteryPercent(null);
    setState(null);
    setStatus(current =>
      current === "unsupported" ? current : "idle",
    );
  }, [resetAttempt]);

  return {
    status,
    cubeName,
    batteryPercent,
    errorKey,
    phase,
    state,
    moves,
    tps,
    movesCount: moves.length,
    lowBattery: batteryPercent !== null && batteryPercent <= LOW_BATTERY_PERCENT,
    connect,
    disconnect,
    resync,
  };
}
