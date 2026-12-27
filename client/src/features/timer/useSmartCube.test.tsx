// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { puzzles } from "cubing/puzzles";
import { Alg, Move } from "cubing/alg";
import type { KPattern } from "cubing/kpuzzle";
import { BATTERY_POLL_MS, useSmartCube } from "./useSmartCube";

const h = vi.hoisted(() => ({
  fake: null as ReturnType<typeof makeFakeCube> | null,
}));

vi.mock("@/features/timer/lib/smartCube", () => ({
  connectSmartCube: vi.fn(async () => h.fake),
  connectSmartCubeUnsupportedReason: () => "idle",
  isSmartCubeSupported: () => true,
}));

vi.mock("@/contexts/LanguageContext", async () => {
  const { translate } = await import("@/lib/i18n");
  return {
    useLanguage: () => ({
      language: "vi" as const,
      t: (key: string, params?: Record<string, string | number>) =>
        translate("vi", key, params),
    }),
  };
});

function makeFakeCube(initial: KPattern) {
  const listeners: Array<(event: unknown) => void> = [];
  let disconnectListener: (() => void) | undefined;
  const cube = {
    pattern: initial,
    stopped: false,
    disconnected: false,
    name: () => "FakeCube 9000",
    battery: 87,
    getPattern: async () => cube.pattern,
    getBattery: async () => cube.battery,
    addAlgLeafListener: (listener: (event: never) => void) => {
      listeners.push(listener as (event: unknown) => void);
    },
    onDisconnect: (listener: () => void) => { disconnectListener = listener; },
    lose() { disconnectListener?.(); },
    invalidMove() { for (const listener of listeners) listener({ latestAlgLeaf: { quantum: {} } }); },
    stopTrackingMoves: () => {
      cube.stopped = true;
    },
    disconnect: () => {
      cube.disconnected = true;
    },
    emit(moveStr: string) {
      const move = Move.fromString(moveStr);
      cube.pattern = cube.pattern.applyMove(move);
      for (const listener of listeners) {
        listener({
          latestAlgLeaf: move,
          timeStamp: Date.now(),
          pattern: cube.pattern,
        });
      }
    },
  };
  return cube;
}

const SOLVED_4 = "R U R' U'";
const kpuzzlePromise = puzzles["3x3x3"].kpuzzle();

beforeEach(() => {
  h.fake = null;
});

afterEach(() => cleanup());

async function setup(
  targetScramble: string,
  buildTarget: (kpuzzle: Awaited<typeof kpuzzlePromise>) => KPattern,
) {
  const kpuzzle = await kpuzzlePromise;
  const cube = makeFakeCube(buildTarget(kpuzzle));
  h.fake = cube;
  const onSolveComplete = vi.fn();
  const rendered = renderHook(() =>
    useSmartCube({
      enabled: true,
      targetScramble,
      onSolveComplete,
    }),
  );
  await act(async () => {
    await rendered.result.current.connect();
  });
  return { ...rendered, cube, onSolveComplete };
}

const atScramble =
  (scramble: string) =>
  (kpuzzle: Awaited<typeof kpuzzlePromise>) =>
    kpuzzle.defaultPattern().applyAlg(new Alg(scramble));

describe("useSmartCube", () => {
  it("connects: battery, name, phase ready when cube is at the scramble", async () => {
    const { result } = await setup(SOLVED_4, atScramble(SOLVED_4));
    expect(result.current.status).toBe("connected");
    expect(result.current.batteryPercent).toBe(87);
    expect(result.current.cubeName).toBe("FakeCube 9000");
    expect(result.current.phase).toBe("ready");
    expect(result.current.state).toHaveLength(54);
  });

  it("detects a full solve: arm → first move → solved → onSolveComplete", async () => {
    const { result, cube, onSolveComplete } = await setup(SOLVED_4, atScramble(SOLVED_4));
    expect(result.current.phase).toBe("ready");

    const inverseMoves = ["U", "R", "U'", "R'"];
    for (const move of inverseMoves) {
      act(() => cube.emit(move));
    }

    await waitFor(() => expect(onSolveComplete).toHaveBeenCalledTimes(1));
    expect(onSolveComplete.mock.calls[0][0].moves).toEqual(inverseMoves);
    expect(result.current.phase).toBe("completed");
  });

  it("captures only the moves through the solved state within a notification batch", async () => {
    const { cube, onSolveComplete } = await setup(SOLVED_4, atScramble(SOLVED_4));
    const solution = ["U", "R", "U'", "R'"];
    // A transport can deliver several move events without yielding.
    act(() => {
      for (const move of [...solution, "F"]) cube.emit(move);
    });
    await waitFor(() => expect(onSolveComplete).toHaveBeenCalledTimes(1));
    const result = onSolveComplete.mock.calls[0][0];
    expect(result.moves).toEqual(solution);
    expect(result.moveTimes).toHaveLength(solution.length);
    const kpuzzle = await kpuzzlePromise;
    expect(kpuzzle.defaultPattern().applyAlg(new Alg(SOLVED_4 + " " + result.moves.join(" ")))
      .isIdentical(kpuzzle.defaultPattern())).toBe(true);
  });

  it("captures a scramble and solve in the same notification batch without scramble turns", async () => {
    const { cube, onSolveComplete } = await setup(SOLVED_4, kpuzzle => kpuzzle.defaultPattern());
    const solution = ["U", "R", "U'", "R'"];
    act(() => {
      for (const move of ["R", "U", "R'", "U'", ...solution]) cube.emit(move);
    });
    await waitFor(() => expect(onSolveComplete).toHaveBeenCalledTimes(1));
    expect(onSolveComplete.mock.calls[0][0].moves).toEqual(solution);
    expect(onSolveComplete.mock.calls[0][0].moveTimes).toHaveLength(solution.length);
  });

  it("ghi thời điểm từng nước, nước đầu là mốc 0", async () => {
    const { result, cube, onSolveComplete } = await setup(SOLVED_4, atScramble(SOLVED_4));
    expect(result.current.phase).toBe("ready");

    for (const move of ["U", "R", "U'", "R'"]) {
      await new Promise(resolve => setTimeout(resolve, 15));
      act(() => cube.emit(move));
    }
    await waitFor(() => expect(onSolveComplete).toHaveBeenCalledTimes(1));
    const solve = onSolveComplete.mock.calls[0][0];
    expect(solve.moves).toEqual(["U", "R", "U'", "R'"]);
    expect(solve.moveTimes).toHaveLength(4);
    expect(solve.moveTimes[0]).toBe(0);
    for (let index = 1; index < 4; index += 1)
      expect(solve.moveTimes[index]).toBeGreaterThan(solve.moveTimes[index - 1]);
    expect(Math.round(solve.elapsedMs)).toBe(solve.moveTimes[3]);
  });

  it("arms only after the cube reaches the scramble (mid-scramble connect)", async () => {
    const kpuzzle = await kpuzzlePromise;
    const solved = kpuzzle.defaultPattern();
    const cube = makeFakeCube(solved);
    h.fake = cube;
    const onSolveComplete = vi.fn();
    const { result } = renderHook(() =>
      useSmartCube({
        enabled: true,
        targetScramble: SOLVED_4,
        onSolveComplete,
      }),
    );
    await act(async () => {
      await result.current.connect();
    });
    expect(result.current.phase).toBe("idle");

    for (const move of ["R", "U", "R'", "U'"]) {
      act(() => cube.emit(move));
    }
    await waitFor(() => expect(result.current.phase).toBe("ready"));

    for (const move of ["U", "R", "U'", "R'"]) {
      act(() => cube.emit(move));
    }
    await waitFor(() => expect(onSolveComplete).toHaveBeenCalledTimes(1));
    expect(result.current.phase).toBe("completed");
  });

  it("keeps detection disabled for an unparseable scramble", async () => {
    const { result, cube } = await setup("?? not alg ??", (kpuzzle: Awaited<typeof kpuzzlePromise>) => kpuzzle.defaultPattern());
    expect(result.current.phase).toBe("idle");
    act(() => cube.emit("R"));
    expect(result.current.phase).toBe("idle");
  });

  it("errors out instead of faking a solved cube when the state read fails", async () => {
    const kpuzzle = await kpuzzlePromise;
    const cube = makeFakeCube(kpuzzle.defaultPattern());
    cube.getPattern = async () => {
      throw new Error("transient BLE failure");
    };
    h.fake = cube;
    const onSolveComplete = vi.fn();
    const { result } = renderHook(() =>
      useSmartCube({
        enabled: true,
        targetScramble: SOLVED_4,
        onSolveComplete,
      }),
    );
    await act(async () => {
      await result.current.connect();
    });
    expect(result.current.status).toBe("error");
    expect(result.current.errorKey).toBe("failed");
    expect(cube.disconnected).toBe(true);
    expect(cube.stopped).toBe(true);
    expect(onSolveComplete).not.toHaveBeenCalled();
  });

  it("does not detect solves once detection is disabled (room submitted)", async () => {
    const kpuzzle = await kpuzzlePromise;
    const cube = makeFakeCube(kpuzzle.defaultPattern());
    h.fake = cube;
    const onSolveComplete = vi.fn();
    const { result, rerender } = renderHook(
      ({ enabled }) =>
        useSmartCube({
          enabled,
          targetScramble: SOLVED_4,
          onSolveComplete,
        }),
      { initialProps: { enabled: true } },
    );
    await act(async () => {
      await result.current.connect();
    });
    for (const move of ["R", "U", "R'", "U'"]) {
      act(() => cube.emit(move));
    }
    await waitFor(() => expect(result.current.phase).toBe("ready"));

    rerender({ enabled: false });
    for (const move of ["U", "R", "U'", "R'"]) {
      act(() => cube.emit(move));
    }
    await waitFor(() => expect(result.current.phase).not.toBe("completed"));
    expect(onSolveComplete).not.toHaveBeenCalled();
  });

  it("drops an interrupted attempt and ignores delayed packets from the old cube after reconnect", async () => {
    const { result, cube, onSolveComplete } = await setup(SOLVED_4, atScramble(SOLVED_4));
    act(() => cube.emit("U"));
    await waitFor(() => expect(result.current.phase).toBe("solving"));
    act(() => cube.lose());
    expect(result.current.status).toBe("lost");
    expect(result.current.phase).toBe("idle");
    expect(result.current.moves).toEqual([]);
    const kpuzzle = await kpuzzlePromise;
    const replacement = makeFakeCube(kpuzzle.defaultPattern());
    h.fake = replacement;
    await act(async () => { await result.current.connect(); });
    expect(result.current.phase).toBe("idle");
    expect(onSolveComplete).not.toHaveBeenCalled();
    // Late notifications from the disconnected handle cannot modify the new stream.
    act(() => cube.emit("R"));
    expect(result.current.moves).toEqual([]);
    expect(onSolveComplete).not.toHaveBeenCalled();

    for (const move of ["R", "U", "R'", "U'"]) act(() => replacement.emit(move));
    await waitFor(() => expect(result.current.phase).toBe("ready"));
    for (const move of ["U", "R", "U'", "R'"]) act(() => replacement.emit(move));
    await waitFor(() => expect(onSolveComplete).toHaveBeenCalledTimes(1));
    expect(onSolveComplete.mock.calls[0][0].moves).toEqual(["U", "R", "U'", "R'"]);
  });

  it("quarantines a failed move application until a fresh physical pattern is read", async () => {
    const { result, cube, onSolveComplete } = await setup(SOLVED_4, atScramble(SOLVED_4));
    act(() => cube.emit("U"));
    await waitFor(() => expect(result.current.phase).toBe("solving"));
    act(() => cube.invalidMove());
    expect(result.current.phase).toBe("idle");
    expect(result.current.state).toBeNull();
    for (const move of ["R", "U'", "R'"]) act(() => cube.emit(move));
    expect(onSolveComplete).not.toHaveBeenCalled();
    await act(async () => { expect(await result.current.resync()).toBe("synced"); });
    expect(result.current.phase).toBe("idle");
    expect(onSolveComplete).not.toHaveBeenCalled();
  });

  it("disconnects cleanly", async () => {
    const { result, cube } = await setup(SOLVED_4, atScramble(SOLVED_4));
    act(() => result.current.disconnect());
    expect(result.current.status).toBe("idle");
    expect(result.current.state).toBeNull();
    expect(cube.disconnected).toBe(true);
    expect(cube.stopped).toBe(true);
  });
});




describe("useSmartCube health and resync", () => {
  it("flags a low battery and refreshes the level on the poll", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { result, cube } = await setup(SOLVED_4, atScramble(SOLVED_4));
      expect(result.current.lowBattery).toBe(false);
      cube.battery = 15;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(BATTERY_POLL_MS + 10);
      });
      expect(result.current.batteryPercent).toBe(15);
      expect(result.current.lowBattery).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("marks the cube as lost after two failed polls and lets the user reconnect", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { result, cube } = await setup(SOLVED_4, atScramble(SOLVED_4));
      cube.getBattery = async () => {
        throw new Error("gatt disconnected");
      };
      await act(async () => {
        await vi.advanceTimersByTimeAsync(BATTERY_POLL_MS * 2 + 50);
      });
      expect(result.current.status).toBe("lost");
      expect(cube.disconnected).toBe(true);
      expect(result.current.batteryPercent).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("resync adopts the real cube state when a move packet was lost", async () => {
    const { result, cube } = await setup(SOLVED_4, atScramble(SOLVED_4));
    expect(await result.current.resync()).toBe("unchanged");
    const before = result.current.state;
    cube.pattern = cube.pattern.applyMove(Move.fromString("F"));
    let outcome: string | undefined;
    await act(async () => {
      outcome = await result.current.resync();
    });
    expect(outcome).toBe("synced");
    expect(result.current.state).not.toBe(before);
  });

  it("resync reports failure without a cube", async () => {
    const { result } = renderHook(() => useSmartCube({ enabled: true, targetScramble: SOLVED_4 }));
    expect(await result.current.resync()).toBe("failed");
  });
});
