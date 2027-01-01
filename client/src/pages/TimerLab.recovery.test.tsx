// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MouseEvent } from "react";
import { LanguageProvider } from "@/contexts/LanguageContext";

vi.mock("@/components/common/CubeNet", () => ({ CubeNet: () => <div data-testid="cube-net" />, CUBE_COLOR: { U: "#fff", R: "#f00", F: "#0a0", D: "#ff0", L: "#f80", B: "#00f" } }));
vi.mock("@/components/common/PuzzleScramblePreview", () => ({ PuzzleScramblePreview: ({ eventId }: { eventId: string }) => <div data-testid="puzzle-preview">{eventId} preview</div> }));
vi.mock("@/features/last-layerStudyLab", () => ({ LastLayerStudyLab: () => <div data-testid="last-layer-study" /> }));
vi.mock("recharts", () => ({ Bar: () => null, BarChart: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>, Line: () => null, LineChart: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>, ResponsiveContainer: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>, Tooltip: () => null, XAxis: () => null, YAxis: () => null }));
const scrambleState = vi.hoisted(() => ({ sameText: false, requests: 0 }));
const effects = vi.hoisted(() => ({ share: vi.fn(), xp: vi.fn() }));
const hardware = vi.hoisted(() => ({
  bluetooth: "idle" as string,
  smartCube: "idle" as string,
  phase: "idle" as string,
  timer: null as EventTarget | null,
  completeSmart: null as ((result: { elapsedMs: number; moves: string[]; moveTimes: number[]; phaseSplits: [] }) => void) | null,
}));
vi.mock("@/features/timer/useBluetoothTimer", () => ({ useBluetoothTimer: () => ({
  status: hardware.bluetooth, deviceName: "Fixture Timer", timer: hardware.bluetooth === "connected" ? hardware.timer : null,
  lostConnection: false, errorKey: null, connect: vi.fn(), disconnect: vi.fn(),
}) }));
vi.mock("@/features/timer/useSmartCube", () => ({ useSmartCube: (options: { onSolveComplete: typeof hardware.completeSmart }) => {
  hardware.completeSmart = options.onSolveComplete;
  return {
    status: hardware.smartCube, phase: hardware.phase, cubeName: "Fixture Cube", batteryPercent: 100,
    errorKey: null, state: null, moves: [], tps: null, movesCount: 0, lowBattery: false,
    connect: vi.fn(), disconnect: vi.fn(), resync: vi.fn(),
  };
} }));
vi.mock("@/features/community/lib/useShareRecords", () => ({ useShareRecords: () => effects.share }));
vi.mock("@/features/timer/lib/announceXp", () => ({ announceXp: effects.xp }));
vi.mock("@/lib/timerEvents", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/timerEvents")>()), generateTimerScramble: async () => { scrambleState.requests++; if (scrambleState.sameText) return "R U R' U'"; return `R U R' ${scrambleState.requests === 1 ? "F" : "B"}`; } }));
vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({ feed: { shareRecord: { useMutation: () => ({ mutate: () => undefined }) } }, wca: { records: { useQuery: () => ({ data: undefined, isLoading: false, isError: false }) } }, cfopAccount: { me: { useQuery: () => ({ data: null, isLoading: false, isError: false }) }, wca: { profile: { useQuery: () => ({ data: null, isLoading: false, isError: false }) } } } }));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));;

import { translate } from "@/lib/i18n";
import TimerLab from "./TimerLab";
import { readSolveHistory } from "@/lib/solveHistory";
import { readPendingScramble, writePendingScramble } from "@/features/timer/lib/pendingScramble";
import { toast, Toaster } from "sonner";


import { createSession } from "@/lib/solveSessions";
import { TIMER_HOLD_KEY, TIMER_INSPECTION_KEY } from "@/lib/appSettings";
import { CFOP_CLOUD_SYNC_EVENT } from "@/lib/cloudSyncSignal";
import { adoptAccountData, ACCOUNT_OWNER_KEY } from "@/lib/accountData";

const ORIGINAL = "R U R' U'";
const NEW = "R U R' F";
const renderTimer = (withToaster = false) => {
  localStorage.setItem("cfop-language", "vi");
  localStorage.setItem("cfop-timer-event", "333");
  localStorage.setItem(TIMER_INSPECTION_KEY, "off");
  localStorage.setItem(TIMER_HOLD_KEY, "0");
  writePendingScramble({ eventId: "333", practiceKind: "standard", scramble: ORIGINAL, draw: null });
  const tree = () => <LanguageProvider><TimerLab />{withToaster ? <Toaster theme="light" /> : null}</LanguageProvider>;
  const view = render(tree());
  return { ...view, refresh: () => view.rerender(tree()) };
};
afterEach(() => {
  cleanup(); vi.useRealTimers(); localStorage.clear(); sessionStorage.clear();
  scrambleState.requests = 0; scrambleState.sameText = false; effects.share.mockClear(); effects.xp.mockClear(); vi.restoreAllMocks();
  hardware.bluetooth = "idle"; hardware.smartCube = "idle"; hardware.phase = "idle"; hardware.timer = null; hardware.completeSmart = null;
});
const failHistoryWrites = () => {
  const originalWrite = Storage.prototype.setItem;
  return vi.spyOn(Storage.prototype, "setItem").mockImplementation(function(this: Storage, key, value) {
    if (this === localStorage && key === "cfop-solve-history-v1") throw new DOMException("quota", "QuotaExceededError");
    return originalWrite.call(this, key, value);
  });
};
const latestRetryAction = () => {
  const notify = vi.mocked(toast.error);
  const action = notify.mock.calls.at(-1)?.[1]?.action;
  if (!action || typeof action !== "object" || !("onClick" in action) || typeof action.onClick !== "function") throw new Error("Missing retry action");
  return action;
};
const finishTimedWithFailure = () => {
  const failed = failHistoryWrites();
  const notify = vi.spyOn(toast, "error").mockImplementation(() => "");
  vi.useFakeTimers();
  fireEvent.keyDown(window, { key: " ", code: "Space" });
  fireEvent.keyUp(window, { key: " ", code: "Space" });
  act(() => vi.advanceTimersByTime(5000));
  fireEvent.keyDown(window, { key: "a", code: "KeyA" });
  act(() => vi.advanceTimersByTime(150));
  expect(readSolveHistory()).toEqual([]);
  expect(readPendingScramble("333", "standard")?.scramble).toBe(ORIGINAL);
  expect(notify).toHaveBeenCalledWith(translate("vi", "timer.historySaveFailed"), expect.objectContaining({
    action: expect.objectContaining({ label: translate("vi", "timer.retrySave") })
  }));
  const action = latestRetryAction();
  failed.mockRestore();
  return action;
};
type RetryAction = { onClick: (event: MouseEvent<HTMLButtonElement>) => void };
const retryEvent = () => new window.MouseEvent("click", { cancelable: true }) as unknown as MouseEvent<HTMLButtonElement>;
const invokeRetry = async (action: RetryAction) => {
  const event = retryEvent();
  await act(async () => { action.onClick(event); await Promise.resolve(); });
  return event.defaultPrevented;
};
const retry = async (action: RetryAction) => {
  await invokeRetry(action);
  expect(readSolveHistory()).toEqual([expect.objectContaining({
    input: ORIGINAL, elapsedMs: 5000, eventId: "333", source: "manual", penalty: "none"
  })]);
};
const beginNewTimedSolve = () => {
  act(() => vi.advanceTimersByTime(500));
  fireEvent.keyDown(window, { key: " ", code: "Space" });
  fireEvent.keyUp(window, { key: " ", code: "Space" });
};
const finishNewTimedSolve = async () => {
  act(() => vi.advanceTimersByTime(3000));
  fireEvent.keyDown(window, { key: "a", code: "KeyA" });
  await act(async () => { vi.advanceTimersByTime(150); await Promise.resolve(); });
};
describe("Synthetic newly timed save failure regression, actual SolveTimer", () => {
  it("advances the untouched pending scramble exactly once after the saved solve retry", async () => {
    renderTimer();
    const notify = vi.spyOn(toast, "success").mockImplementation(() => "");
    const action = finishTimedWithFailure();
    await retry(action);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith(translate("vi", "timer.retrySaveDone"));
    expect(effects.share).not.toHaveBeenCalled();
    expect(effects.xp).not.toHaveBeenCalled();
    expect(readPendingScramble("333", "standard")?.scramble).toBe(NEW);
    expect(scrambleState.requests).toBe(1);
    await retry(action);
    expect(scrambleState.requests).toBe(1);
    expect(notify).toHaveBeenCalledTimes(1);
  });
  it("keeps the exact queued attempt until a retry really persists it", async () => {
    renderTimer();
    const action = finishTimedWithFailure();
    const failed = failHistoryWrites();
    await invokeRetry(action);
    expect(readSolveHistory()).toEqual([]);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(ORIGINAL);
    expect(scrambleState.requests).toBe(0);
    failed.mockRestore();
    await retry(action);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(NEW);
    expect(scrambleState.requests).toBe(1);
  });
  it("ignores a reentrant retry during the synchronous successful storage notification", async () => {
    renderTimer();
    const action = finishTimedWithFailure();
    const reenter = () => action.onClick(retryEvent());
    window.addEventListener(CFOP_CLOUD_SYNC_EVENT, reenter, { once: true });
    try {
      await retry(action);
      expect(readPendingScramble("333", "standard")?.scramble).toBe(NEW);
      expect(scrambleState.requests).toBe(1);
    } finally {
      window.removeEventListener(CFOP_CLOUD_SYNC_EVENT, reenter);
    }
  });
  it("does not replace a newer explicit scramble after recovering the old solve", async () => {
    renderTimer();
    const action = finishTimedWithFailure();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Tạo trường hợp mới" })); await Promise.resolve(); });
    expect(readPendingScramble("333", "standard")?.scramble).toBe(NEW);
    await retry(action);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(NEW);
    expect(scrambleState.requests).toBe(1);
  });
  it("does not replace newer scramble identity even if its notation matches the earlier failed attempt", async () => {
    renderTimer();
    const action = finishTimedWithFailure();
    scrambleState.sameText = true;
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Tạo trường hợp mới" })); await Promise.resolve(); });
    expect(scrambleState.requests).toBe(1);
    await retry(action);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(ORIGINAL);
    expect(scrambleState.requests).toBe(1);
  });
  it("does not advance a scramble while a newer timed attempt is in flight", async () => {
    renderTimer();
    const action = finishTimedWithFailure();
    beginNewTimedSolve();
    await retry(action);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(ORIGINAL);
    expect(scrambleState.requests).toBe(0);
    await finishNewTimedSolve();
    expect(readSolveHistory()).toEqual([
      expect.objectContaining({ input: ORIGINAL, elapsedMs: 3000, eventId: "333" }),
      expect.objectContaining({ input: ORIGINAL, elapsedMs: 5000, eventId: "333" })
    ]);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(NEW);
    expect(scrambleState.requests).toBe(1);
    await invokeRetry(action);
    expect(readSolveHistory()).toHaveLength(2);
    expect(scrambleState.requests).toBe(1);
  });
  it("does not advance again after a newer timed attempt has saved and generated a fresh scramble", async () => {
    renderTimer();
    const action = finishTimedWithFailure();
    beginNewTimedSolve();
    await finishNewTimedSolve();
    expect(readPendingScramble("333", "standard")?.scramble).toBe(NEW);
    expect(readSolveHistory()).toHaveLength(1);
    await invokeRetry(action);
    expect(readSolveHistory()).toEqual([
      expect.objectContaining({ input: ORIGINAL, elapsedMs: 5000 }),
      expect.objectContaining({ input: ORIGINAL, elapsedMs: 3000 }),
    ]);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(NEW);
    expect(scrambleState.requests).toBe(1);
  });
  it("does not advance a scramble after an explicit session switch", async () => {
    const session = createSession({ name: "Secondary", eventId: "333" });
    renderTimer();
    const action = finishTimedWithFailure();
    const select = screen.getByRole("combobox", { name: "Phiên" });
    fireEvent.click(select);
    fireEvent.click(screen.getByRole("option", { name: "Secondary (0)" }));
    expect(localStorage.getItem("cfop-timer-session-333")).toBe(session.id);
    await retry(action);
    expect(readSolveHistory()[0]?.sessionId).toBeUndefined();
    expect(readPendingScramble("333", "standard")?.scramble).toBe(ORIGINAL);
    expect(scrambleState.requests).toBe(0);
  });
  it.each(["bluetooth", "smartCube"] as const)("does not revive the old intent after %s connects and disconnects", async (device) => {
    const view = renderTimer();
    const action = finishTimedWithFailure();
    hardware[device] = "connecting";
    view.refresh();
    hardware[device] = "connected";
    hardware.timer = new EventTarget();
    view.refresh();
    hardware[device] = "idle";
    view.refresh();
    await retry(action);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(ORIGINAL);
    expect(scrambleState.requests).toBe(0);
  });
  it("keeps the pending scramble while the actual Bluetooth hero is timing a new attempt", async () => {
    const view = renderTimer();
    const action = finishTimedWithFailure();
    const timer = new EventTarget();
    hardware.timer = timer;
    hardware.bluetooth = "connected";
    view.refresh();
    act(() => timer.dispatchEvent(new Event("start")));
    await retry(action);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(ORIGINAL);
    expect(scrambleState.requests).toBe(0);
    await act(async () => { timer.dispatchEvent(new CustomEvent("stop", { detail: { currentTime: 3000 } })); await Promise.resolve(); });
    expect(readSolveHistory()).toEqual([
      expect.objectContaining({ input: ORIGINAL, elapsedMs: 3000, source: "bluetooth" }),
      expect.objectContaining({ input: ORIGINAL, elapsedMs: 5000, source: "manual" }),
    ]);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(NEW);
    expect(scrambleState.requests).toBe(1);
  });
  it("keeps the pending scramble while the actual Smart Cube hero is timing a new attempt", async () => {
    const view = renderTimer();
    const action = finishTimedWithFailure();
    hardware.smartCube = "connected";
    hardware.phase = "solving";
    view.refresh();
    await retry(action);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(ORIGINAL);
    expect(scrambleState.requests).toBe(0);
    await act(async () => { hardware.completeSmart?.({ elapsedMs: 3000, moves: ["R"], moveTimes: [0], phaseSplits: [] }); await Promise.resolve(); });
    expect(readSolveHistory()).toEqual([
      expect.objectContaining({ input: ORIGINAL, elapsedMs: 3000, source: "smartcube" }),
      expect.objectContaining({ input: ORIGINAL, elapsedMs: 5000, source: "manual" }),
    ]);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(NEW);
    expect(scrambleState.requests).toBe(1);
  });
  it("holds a queued solve from a different local-data owner and saves it only after returning", async () => {
    expect(adoptAccountData(101)).toBe("kept");
    const view = renderTimer();
    const action = finishTimedWithFailure();
    expect(adoptAccountData(102)).toBe("switched");
    view.refresh();
    await invokeRetry(action);
    expect(readSolveHistory()).toEqual([]);
    expect(vi.mocked(toast.error)).toHaveBeenLastCalledWith(translate("vi", "timer.retryOwnerMismatch"), expect.objectContaining({
      action: expect.objectContaining({ label: translate("vi", "timer.retrySave") })
    }));
    expect(readPendingScramble("333", "standard")?.scramble).toBe(ORIGINAL);
    expect(scrambleState.requests).toBe(0);
    expect(adoptAccountData(101)).toBe("switched");
    view.refresh();
    await retry(action);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(ORIGINAL);
    expect(scrambleState.requests).toBe(0);
  });
  it("retains both owners' queued readings but saves only the currently verified owner's reading each time", async () => {
    expect(adoptAccountData(101)).toBe("kept");
    const view = renderTimer();
    const originalAction = finishTimedWithFailure();
    expect(adoptAccountData(102)).toBe("switched");
    view.refresh();
    const failed = failHistoryWrites();
    beginNewTimedSolve();
    await finishNewTimedSolve();
    expect(readSolveHistory()).toEqual([]);
    const newerAction = latestRetryAction();
    failed.mockRestore();
    await invokeRetry(newerAction);
    expect(readSolveHistory()).toEqual([expect.objectContaining({ input: ORIGINAL, elapsedMs: 3000 })]);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(NEW);
    expect(scrambleState.requests).toBe(1);
    expect(adoptAccountData(101)).toBe("switched");
    view.refresh();
    await retry(originalAction);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(NEW);
    expect(scrambleState.requests).toBe(1);
    expect(adoptAccountData(102)).toBe("switched");
    view.refresh();
    expect(readSolveHistory()).toEqual([expect.objectContaining({ input: ORIGINAL, elapsedMs: 3000 })]);
    await invokeRetry(newerAction);
    expect(readSolveHistory()).toHaveLength(1);
  });
  it("does not write an externally timed queued result to another owner", async () => {
    expect(adoptAccountData(101)).toBe("kept");
    const view = renderTimer();
    const timer = new EventTarget();
    hardware.timer = timer;
    hardware.bluetooth = "connected";
    view.refresh();
    act(() => timer.dispatchEvent(new Event("start")));
    const notify = vi.spyOn(toast, "error").mockImplementation(() => "");
    const failed = failHistoryWrites();
    act(() => timer.dispatchEvent(new CustomEvent("stop", { detail: { currentTime: 4321 } })));
    expect(readSolveHistory()).toEqual([]);
    expect(notify).toHaveBeenCalledWith(translate("vi", "timer.historySaveFailed"), expect.anything());
    const action = latestRetryAction();
    failed.mockRestore();
    expect(adoptAccountData(102)).toBe("switched");
    view.refresh();
    await invokeRetry(action);
    expect(readSolveHistory()).toEqual([]);
    expect(adoptAccountData(101)).toBe("switched");
    view.refresh();
    await invokeRetry(action);
    expect(readSolveHistory()).toEqual([expect.objectContaining({ input: ORIGINAL, elapsedMs: 4321, source: "bluetooth" })]);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(ORIGINAL);
    expect(scrambleState.requests).toBe(0);
  });
  it("does not reattribute an unreadable owner key to the guest queue", async () => {
    renderTimer();
    const action = finishTimedWithFailure();
    const read = Storage.prototype.getItem;
    const failed = vi.spyOn(Storage.prototype, "getItem").mockImplementation(function(this: Storage, key) {
      if (this === localStorage && key === ACCOUNT_OWNER_KEY) throw new DOMException("blocked", "SecurityError");
      return read.call(this, key);
    });
    await invokeRetry(action);
    expect(readSolveHistory()).toEqual([]);
    expect(scrambleState.requests).toBe(0);
    failed.mockRestore();
    await retry(action);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(NEW);
  });
  it("keeps the actual Sonner retry button reachable until storage and ownership permit persistence", async () => {
    expect(adoptAccountData(101)).toBe("kept");
    const view = renderTimer(true);
    const failed = failHistoryWrites();
    vi.useFakeTimers();
    fireEvent.keyDown(window, { key: " ", code: "Space" });
    fireEvent.keyUp(window, { key: " ", code: "Space" });
    act(() => vi.advanceTimersByTime(5000));
    fireEvent.keyDown(window, { key: "a", code: "KeyA" });
    await act(async () => { vi.advanceTimersByTime(200); await Promise.resolve(); });
    const flushToast = () => act(async () => { vi.advanceTimersByTime(500); await Promise.resolve(); });
    const button = () => screen.getByRole("button", { name: translate("vi", "timer.retrySave") });
    fireEvent.click(button());
    await flushToast();
    expect(button()).toBeInTheDocument();
    expect(readSolveHistory()).toEqual([]);
    failed.mockRestore();
    expect(adoptAccountData(102)).toBe("switched");
    view.refresh();
    fireEvent.click(button());
    await flushToast();
    expect(button()).toBeInTheDocument();
    expect(screen.getByText(translate("vi", "timer.retryOwnerMismatch"))).toBeInTheDocument();
    expect(readSolveHistory()).toEqual([]);
    expect(adoptAccountData(101)).toBe("switched");
    view.refresh();
    fireEvent.click(button());
    await flushToast();
    expect(screen.queryByRole("button", { name: translate("vi", "timer.retrySave") })).toBeNull();
    expect(readSolveHistory()).toEqual([expect.objectContaining({ input: ORIGINAL, elapsedMs: 5000 })]);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(ORIGINAL);
    toast.dismiss();
  });
  it("does not alter the next mounted Timer when an old toast is retried", async () => {
    const first = renderTimer();
    const action = finishTimedWithFailure();
    first.unmount();
    renderTimer();
    await retry(action);
    expect(readPendingScramble("333", "standard")?.scramble).toBe(ORIGINAL);
    expect(scrambleState.requests).toBe(0);
  });
});
