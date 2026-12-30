// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Switch } from "wouter";
import { LanguageProvider } from "@/contexts/LanguageContext";
vi.mock("@/components/common/CubeNet", () => ({ CubeNet: () => <div data-testid="cube-net" />, CUBE_COLOR: { U: "#fff", R: "#f00", F: "#0a0", D: "#ff0", L: "#f80", B: "#00f" } }));
vi.mock("@/components/common/PuzzleScramblePreview", () => ({ PuzzleScramblePreview: ({ eventId }: { eventId: string }) => <div data-testid="puzzle-preview">{eventId} preview</div> }));
// The clock is stubbed; the route, setup, practice generator, session creation,
// recordSolve/history persistence, Coach and all evidence filters are real.
vi.mock("@/components/common/SolveTimer", async () => {
  const { useState } = await import("react");
  return { SolveTimer: ({ onComplete, onModeChange, header, capturePhaseSplits }: React.ComponentProps<typeof import("@/components/common/SolveTimer").SolveTimer>) => {
    const [running, setRunning] = useState(false);
    return <div>{header}<button data-testid="loop-start" onClick={() => { setRunning(true); onModeChange?.("running"); }}>Start clock</button>
      {running ? <button data-testid="loop-stop" data-splits={String(Boolean(capturePhaseSplits))} onClick={() => {
        setRunning(false); onModeChange?.("completed");
        onComplete?.({ elapsedMs: capturePhaseSplits ? 8_000 : 10_000, inspectionMs: 0, automaticPenalty: "none",
          phaseSplits: capturePhaseSplits ? [
            { phase: "Cross", markedAtMs: 1000, elapsedMs: 1000 },
            { phase: "F2L", markedAtMs: 6000, elapsedMs: 5000 },
            { phase: "OLL", markedAtMs: 7000, elapsedMs: 1000 },
            { phase: "PLL", markedAtMs: 8000, elapsedMs: 1000 },
          ] : [] });
      }}>Stop clock</button> : null}</div>;
  } };
});
vi.mock("@/features/last-layerStudyLab", () => ({ LastLayerStudyLab: () => <div data-testid="last-layer-study" /> }));
vi.mock("recharts", () => ({ Bar: () => null, BarChart: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>, Line: () => null, LineChart: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>, ResponsiveContainer: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>, Tooltip: () => null, XAxis: () => null, YAxis: () => null }));
vi.mock("@/lib/timerEvents", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/timerEvents")>()), generateTimerScramble: async (eventId: string) => `${eventId} scramble` }));
vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({ feed: { shareRecord: { useMutation: () => ({ mutate: () => undefined }) } }, wca: { records: { useQuery: () => ({ data: undefined, isLoading: false, isError: false }) } }, cfopAccount: { me: { useQuery: () => ({ data: null, isLoading: false, isError: false }) }, wca: { profile: { useQuery: () => ({ data: null, isLoading: false, isError: false }) } } } }));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));;

import Coach from "./Coach";
import { f2lEntries } from "@/features/coach/lib/coachF2LInsights.fixtures";
import TimerLab from "./TimerLab";
import { coachDrillStorageKey, readCoachDrill, writeCoachDrill } from "@/features/coach/lib/coachDrillPreference";
import { buildCoachDrillProgress, countCoachExactCasePractice } from "@/features/coach/lib/coachDrillCycle";
import { createCoachTimerPath, readCoachTimerCase } from "@/lib/coachTimerLink";
import { competitiveEntries, createSession, readStoredSessions } from "@/lib/solveSessions";
import { readSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { ACCOUNT_OWNER_KEY } from "@/lib/accountData";
import { writePendingScramble } from "@/features/timer/lib/pendingScramble";

let now = Date.UTC(2026, 11, 27);
const DAY = 86_400_000;
const baseline = () => Array.from({ length: 5 }, (_, i): SolveHistoryEntry => ({
  id: `baseline-${i}`, createdAt: now - DAY, elapsedMs: 10_000, inspectionMs: 0, penalty: "none",
  input: "R U", inputKind: "scramble", moves: 0, solution: "", note: "", tags: [], eventId: "333", source: "manual",
  phaseSplits: [
    { phase: "Cross", markedAtMs: 1000, elapsedMs: 1000 },
    { phase: "F2L", markedAtMs: 8000, elapsedMs: 7000 },
    { phase: "OLL", markedAtMs: 9000, elapsedMs: 1000 },
    { phase: "PLL", markedAtMs: 10000, elapsedMs: 1000 },
  ],
}));
const go = (path: string) => act(() => window.history.pushState(null, "", path));
const mount = () => render(<LanguageProvider><Switch><Route path="/coach"><Coach /></Route><Route path="/timer"><TimerLab /></Route></Switch></LanguageProvider>);
const dialog = () => screen.getByRole("dialog", { name: "Thiết lập luyện từ Coach" });
const apply = () => fireEvent.click(within(dialog()).getByRole("button", { name: "Áp dụng thiết lập" }));
const cancel = () => fireEvent.click(within(dialog()).getByRole("button", { name: "Giữ thiết lập hiện tại" }));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem("cfop-language", "vi");
  now = Date.UTC(2026, 11, 27);
  vi.spyOn(Date, "now").mockImplementation(() => now);
  window.history.replaceState(null, "", "/coach");
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); window.history.replaceState(null, "", "/"); });

async function complete(expected: number, splits = false) {
  // The mock completion reports 8s/10s; advance the fake clock by the
  // same elapsed duration and start strictly after any checkpoint.
  now += 1;
  fireEvent.click(await screen.findByTestId("loop-start"));
  now += splits ? 8_000 : 10_000;
  const stop = await screen.findByTestId("loop-stop");
  expect(stop).toHaveAttribute("data-splits", String(splits));
  fireEvent.click(stop);
  await vi.waitFor(() => expect(readSolveHistory()).toHaveLength(expected));
}

describe("Coach → actual Timer history → Coach", () => {
  it("starts the tracked phase cycle with the evidenced exact case, then credits a real Timer save",async()=>{
    const before=[...f2lEntries(now),...Array.from({length:12},(_,i)=>({...baseline()[0]!,id:"phase-"+i}))];
    localStorage.setItem("cfop-solve-history-v1",JSON.stringify(before));
    mount();
    const weekly=within(screen.getByRole("region",{name:"Việc ưu tiên tuần này"}));
    fireEvent.click(await weekly.findByRole("button",{name:"Bắt đầu vòng luyện với F2L-04-BL"}));
    expect(readCoachTimerCase(window.location.search)).toBe("F2L-04-BL");
    await screen.findByRole("dialog",{name:"Thiết lập luyện từ Coach"});
    expect(readCoachDrill()?.phase).toBe("f2l");
    expect(readSolveHistory()).toHaveLength(before.length);
    expect(buildCoachDrillProgress(readSolveHistory(),readStoredSessions(),readCoachDrill()!,now).practiceValid).toBe(0);
    apply();
    await screen.findByTestId("practice-case");
    await complete(before.length+1);
    expect(readSolveHistory()[0].tags).toContain("F2L-04-BL");
    expect(countCoachExactCasePractice(readSolveHistory(),readStoredSessions(),"f2l","F2L-04-BL",now)).toEqual({valid:1,attempts:1});
    go("/coach");
    expect(await screen.findByText(/Case hợp lệ: 1\/10/)).toBeVisible();
  });
  it("records no progress from opening a link, then records real matching case solves and remeasures separate full solves, across reload", async () => {
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(baseline()));
    localStorage.setItem("cfop-timer-event", "222");
    localStorage.setItem("cfop-timer-session-222", "previous-session");
    let view = mount();
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu luyện F2L" }));
    expect(window.location.search).toMatch(/coach=f2l/);
    await screen.findByRole("dialog", { name: "Thiết lập luyện từ Coach" });
    expect(readCoachDrill()?.phase).toBe("f2l");
    expect(readSolveHistory()).toHaveLength(5);
    expect(localStorage.getItem("cfop-timer-event")).toBe("222");
    expect(buildCoachDrillProgress(readSolveHistory(), readStoredSessions(), readCoachDrill()!, now).practiceValid).toBe(0);
    apply();
    await screen.findByTestId("practice-case");
    expect(window.location.search).toBe("");
    expect(localStorage.getItem("cfop-timer-event")).toBe("333");
    expect(localStorage.getItem("cfop-timer-session-222")).toBe("previous-session");

    for (let i = 0; i < 10; i += 1) {
      await complete(6 + i);
      const newest = readSolveHistory()[0];
      expect(newest.sessionId?.startsWith("practice:")).toBe(true);
      expect(newest.tags[0]).toMatch(/^F2L-/);
      // Route reload after actual saved practice solves: same practice mode,
      // no stale setup dialog and no ordinary-PB classification.
      if (i === 2) {
        view.unmount();
        view = mount();
        await screen.findByTestId("practice-case");
        expect(screen.queryByRole("dialog", { name: "Thiết lập luyện từ Coach" })).toBeNull();
      }
    }
    expect(competitiveEntries(readSolveHistory(), readStoredSessions())).toHaveLength(5);
    go("/coach");
    expect(await screen.findByText(/Case hợp lệ: 10\/10/)).toBeVisible();
    now += 1_000;
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu đo lại" }));
    await screen.findByRole("dialog", { name: "Thiết lập luyện từ Coach" });
    expect(readSolveHistory()).toHaveLength(15);
    apply();
    await screen.findByTestId("loop-start");
    expect(localStorage.getItem("cfop-timer-practice")).toBe("standard");
    expect(localStorage.getItem("cfop-timer-session-333")).toBe("default");
    for (let i = 0; i < 5; i += 1) await complete(16 + i, true);
    const full = competitiveEntries(readSolveHistory(), readStoredSessions());
    expect(full).toHaveLength(10);
    expect(full.slice(0, 5).every(entry => entry.tags.length === 0 && entry.phaseSplits.length === 4)).toBe(true);
    go("/coach");
    expect(await screen.findByText(/Lượt 3×3 đầy đủ hợp lệ mới: 5\/5/)).toBeVisible();
    expect(screen.getByText(/Sau: trung bình 00:08.00/)).toBeVisible();
    expect(screen.getByText(/F2L \(ghi mốc thủ công\): trước 00:07.00 \(5 lượt\), sau 00:05.00 \(5 lượt\)/)).toBeVisible();
    expect(screen.getByText(/không chứng minh bài luyện gây cải thiện/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Kết thúc vòng theo dõi" }));
    expect(readCoachDrill()).toBeNull();
    expect(readSolveHistory()).toHaveLength(20);
  });

  it("warns before merging a Coach practice session into ordinary records", async () => {
    const before = baseline();
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(before));
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu luyện F2L" }));
    await screen.findByRole("dialog", { name: "Thiết lập luyện từ Coach" });
    apply();
    await screen.findByTestId("practice-case");
    await complete(6);
    const stored = readSolveHistory()[0];
    expect(stored.sessionId).toMatch(/^practice:/);
    expect(competitiveEntries(readSolveHistory(), readStoredSessions())).toHaveLength(5);
    fireEvent.click(screen.getByRole("button", { name: "Tùy chọn" }));
    fireEvent.click(await screen.findByRole("button", { name: "Quản lý phiên" }));
    expect(await screen.findByText(/Chuyển từ phiên luyện sang phiên thường/)).toBeVisible();
    fireEvent.click(await screen.findByRole("button", { name: "Gộp và xóa phiên" }));
    const after = readSolveHistory();
    expect(after).toHaveLength(6);
    expect(after.find(entry => entry.id === stored.id)?.tags).toEqual(stored.tags);
    expect(competitiveEntries(after, readStoredSessions())).toHaveLength(6);
  });

  it("warns before a normal Timer session is merged into a marked practice target", async () => {
    const regular = createSession({ name: "Buổi sáng", eventId: "333" });
    const practice = createSession({ name: "Luyện F2L", eventId: "333", kind: "practice" });
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(baseline().map(entry => ({ ...entry, sessionId: regular.id }))));
    localStorage.setItem("cfop-timer-session-333", regular.id);
    window.history.replaceState(null, "", "/timer");
    mount();
    await screen.findByTestId("loop-start");
    expect(competitiveEntries(readSolveHistory(), readStoredSessions())).toHaveLength(5);
    fireEvent.click(screen.getByRole("button", { name: "Tùy chọn" }));
    fireEvent.click(await screen.findByRole("button", { name: "Quản lý phiên" }));
    expect(await screen.findByText(/Chuyển từ phiên luyện sang phiên thường/)).toBeVisible();
    Element.prototype.scrollIntoView ??= () => {};
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.setPointerCapture ??= () => {};
    Element.prototype.releasePointerCapture ??= () => {};
    const user = userEvent.setup();
    await user.click(screen.getByRole("combobox", { name: /Gộp 5 lượt/ }));
    await user.click(screen.getByRole("option", { name: /◎ Luyện F2L/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Gộp và xóa phiên" }));
    expect(readSolveHistory().every(entry => entry.sessionId === practice.id)).toBe(true);
    expect(competitiveEntries(readSolveHistory(), readStoredSessions())).toHaveLength(0);
  });

  it("counts a saved typed DNF in Coach drill and exact-case attempts without crediting a valid case", async () => {
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(baseline()));
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu luyện F2L" }));
    await screen.findByRole("dialog", { name: "Thiết lập luyện từ Coach" });
    apply();
    await screen.findByTestId("practice-case");

    now += 1000;
    fireEvent.click(screen.getByRole("button", { name: "Tùy chọn" }));
    const input = await screen.findByRole("textbox", { name: "Nhập thời gian" });
    fireEvent.change(input, { target: { value: "DNF" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu lượt" }));
    await vi.waitFor(() => expect(readSolveHistory()).toHaveLength(6));
    const newest = readSolveHistory()[0];
    expect(newest).toMatchObject({ elapsedMs: 0, penalty: "DNF", source: "manual", eventId: "333" });
    expect(newest.sessionId?.startsWith("practice:")).toBe(true);
    expect(newest.tags[0]).toMatch(/^F2L-/);
    expect(competitiveEntries(readSolveHistory(), readStoredSessions())).toHaveLength(5);
    expect(countCoachExactCasePractice(readSolveHistory(), readStoredSessions(), "f2l", newest.tags[0], now)).toEqual({ attempts: 1, valid: 0 });
    go("/coach");
    expect(await screen.findByText(/Case hợp lệ: 0\/10 · 1 lượt đã ghi/)).toBeVisible();
  });

  it("cancels a requested setup without touching the current selection, pending scramble or saved history", async () => {
    localStorage.setItem("cfop-timer-event", "222");
    localStorage.setItem("cfop-timer-session-222", "some-session");
    writePendingScramble({ eventId: "222", practiceKind: "standard", scramble: "R U F", draw: null });
    const pending = sessionStorage.getItem("cfop-timer-pending-scramble");
    const path = createCoachTimerPath("oll")!;
    window.history.replaceState(null, "", path);
    mount();
    await screen.findByRole("dialog", { name: "Thiết lập luyện từ Coach" });
    expect(localStorage.getItem("cfop-timer-event")).toBe("222");
    expect(sessionStorage.getItem("cfop-timer-pending-scramble")).toBe(pending);
    cancel();
    expect(window.location.search).toBe("");
    expect(sessionStorage.getItem("cfop-timer-pending-scramble")).toBe(pending);
    expect(localStorage.getItem("cfop-timer-session-222")).toBe("some-session");
    expect(readStoredSessions()).toHaveLength(0);
    expect(readSolveHistory()).toHaveLength(0);
    go(path); // Back/replayed URL cannot re-open a consumed request.
    expect(screen.queryByRole("dialog", { name: "Thiết lập luyện từ Coach" })).toBeNull();
  });

  it("defers the setup while a regular solve is active and preserves its actual history", async () => {
    window.history.replaceState(null, "", "/timer");
    mount();
    fireEvent.click(await screen.findByTestId("loop-start"));
    go(createCoachTimerPath("pll")!);
    expect(screen.queryByRole("dialog", { name: "Thiết lập luyện từ Coach" })).toBeNull();
    now += 1000;
    fireEvent.click(screen.getByTestId("loop-stop"));
    expect(readSolveHistory()).toHaveLength(1);
    expect(readSolveHistory()[0].sessionId).toBeUndefined();
    expect(readSolveHistory()[0].tags).toEqual([]);
    await screen.findByRole("dialog", { name: "Thiết lập luyện từ Coach" });
    cancel();
    expect(readSolveHistory()).toHaveLength(1);
  });

  it("requires an explicit relay switch followed by a single-puzzle setup confirmation", async () => {
    const path = createCoachTimerPath("oll")!;
    localStorage.setItem("cfop-timer-relay", "relay-2-4");
    window.history.replaceState(null, "", path);
    mount();
    await screen.findByRole("dialog", { name: "Thiết lập luyện từ Coach" });
    expect(localStorage.getItem("cfop-timer-relay")).toBe("relay-2-4");
    fireEvent.click(within(dialog()).getByRole("button", { name: "Chuyển sang 3×3" }));
    await vi.waitFor(() => expect(within(dialog()).getByRole("button", { name: "Áp dụng thiết lập" })).toBeVisible());
    expect(readStoredSessions()).toHaveLength(0);
    apply();
    await screen.findByTestId("practice-case");
    expect(localStorage.getItem("cfop-timer-relay")).toBe("");
    expect(localStorage.getItem("cfop-timer-practice")).toBe("oll");
    expect(readSolveHistory()).toHaveLength(0);
  });

  it("does not resume a previous owner's cycle if ownership changes before the page refreshes", () => {
    expect(writeCoachDrill(coachDrillStorageKey(), { phase: "oll", startedAt: now - 1000, remeasureAt: null })).toBe(true);
    mount();
    const resume = screen.getByRole("button", { name: "Tiếp tục luyện OLL" });
    localStorage.setItem(ACCOUNT_OWNER_KEY, "8");
    fireEvent.click(resume);
    expect(window.location.pathname).toBe("/coach");
    expect(window.location.search).toBe("");
    expect(readCoachDrill()).toBeNull();
    expect(sessionStorage.getItem("cfop-coach-timer-request-v1")).toBeNull();
  });

  it("does not apply a request when the local history owner changes while the prompt was open", async () => {
    localStorage.setItem(ACCOUNT_OWNER_KEY, "7");
    localStorage.setItem("cfop-timer-event", "222");
    window.history.replaceState(null, "", createCoachTimerPath("oll")!);
    mount();
    await screen.findByRole("dialog", { name: "Thiết lập luyện từ Coach" });
    localStorage.setItem(ACCOUNT_OWNER_KEY, "8");
    apply();
    expect(localStorage.getItem("cfop-timer-event")).toBe("222");
    expect(readStoredSessions()).toHaveLength(0);
    expect(readSolveHistory()).toHaveLength(0);
  });
});
