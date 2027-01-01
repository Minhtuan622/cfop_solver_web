import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { RoomRoundPanel } from "@/features/rooms";
import Rooms from "./Rooms";
import { multiBlindResult } from "@/lib/multiBlind";

type PanelProps = Parameters<typeof RoomRoundPanel>[0];
const panel = vi.hoisted(() => ({ props: null as unknown }));
const submit = vi.hoisted(() => ({
  mutate: vi.fn(),
  isPending: false,
  isPaused: false,
  error: null as unknown,
  realMode: false,
  deferred: [] as { variables: { roundId: number }; resolve: (result: unknown) => void; reject: (error: Error) => void }[],
  cache: null as null | { mutationId: number; state: { variables: unknown; status: "pending" | "success" | "error"; isPaused: boolean; error: unknown } }[],
  variables: undefined as { roundId: number } | undefined,
  options: null as null | { onError: (error: unknown, variables: { roundId: number }) => void; onSuccess: (result: unknown, variables: { roundId: number }) => void | Promise<void> },
}));

vi.mock("@/features/rooms", async importOriginal => ({
  ...(await importOriginal<typeof import("@/features/rooms")>()),
  RoomRoundPanel: (props: unknown) => {
    panel.props = props;
    return <div>round-panel</div>;
  },
  RoomSidebar: () => null,
  RoomSidebarSheet: () => null,
  useRoomEvents: () => undefined,
}));

const round = (id: number) => ({ id, sequence: id, scramble: "R", scrambleBundle: ["R"] });
const baseRoomState = {
  room: { id: 1, code: "ABCD", hostAccountId: 2, createdAt: new Date("2026-12-29T01:00:00Z"), maxPlayers: 8, name: "Phòng thử", eventId: "333", format: "ao5", status: "active", currentRound: 1, multiBlindCubes: 2 },
  activeRound: round(1) as ReturnType<typeof round> | null,
  canStartRound: false,
  isHost: false,
  isModerator: false,
  isSpectator: false,
  members: [] as { accountId: number; displayName: string; role: string }[],
  players: [] as { accountId: number; displayName: string; currentResult: { elapsedMs: number; penalty: "none" | "+2" | "DNF"; multiBlindScore?: number | null } | null }[],
  messages: [],
  moderationLogs: [],
  onlineSpectators: [],
  onlineSpectatorCount: 0,
  integrityFlags: [],
  standings: [],
  roundLimit: 5 as number | null,
};
let roomState = { ...baseRoomState };
let mineRooms: { room: typeof baseRoomState.room }[] = [];
let viewerId = 1;
let stateError: Error | null = null;
let stateUpdatedAt = 1;
let hasRoomData = true;
let stateFetching = false;
let statePaused = false;
const idle = { mutate: vi.fn(), reset: vi.fn(), isPending: false };
vi.mock("@/lib/trpc", async () =>
  (await import("@/test/trpcMock")).trpcModule({
    cfopAccount: { me: { useQuery: () => ({ data: { id: viewerId } }) } },
    competition: {
      preview: { useQuery: () => ({ data: undefined }) },
      state: { useQuery: () => ({ data: hasRoomData ? roomState : undefined, isLoading: false, isSuccess: hasRoomData && !stateError, isFetching: stateFetching, isPaused: statePaused, isError: Boolean(stateError), error: stateError, dataUpdatedAt: stateUpdatedAt }) },
      listMine: { useQuery: () => ({ data: mineRooms }) },
      ...Object.fromEntries(
        ["create", "delete", "finish", "grantModerator", "join", "leave", "rematch", "removeSpectator", "revokeModerator", "guestJoin", "removePlayer", "setAllowGuests", "sendMessage", "spectate", "startRound"].map(name => [name, { useMutation: () => idle }])
      ),
      submit: {
        useMutation: (options: typeof submit.options) => {
          submit.options = options;
          return submit;
        },
      },
    },
  })
);
vi.mock("@tanstack/react-query", async importOriginal => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>();
  const base = (await import("@/test/trpcMock")).reactQueryModule(actual);
  return {
    ...base,
    useMutation: (options: Parameters<typeof base.useMutation>[0] & { mutationKey?: string[] }) => {
      if (submit.realMode && options.mutationKey?.join(".") === "competition.submit") {
        const callbacks = options.__args?.[0] as typeof submit.options;
        return actual.useMutation({
          mutationKey: options.mutationKey,
          ...callbacks,
          mutationFn: (variables: { roundId: number }) => new Promise((resolve, reject) => {
            submit.deferred.push({ variables, resolve, reject });
          }),
        });
      }
      return base.useMutation(options);
    },
    useMutationState: (options: {
      filters: { predicate: (item: NonNullable<typeof submit.cache>[number]) => boolean };
      select: (item: NonNullable<typeof submit.cache>[number]) => unknown;
    }) => {
      if (submit.realMode) return actual.useMutationState(options as never);
      const items = submit.cache ?? (submit.variables ? [{ mutationId: 1, state: { variables: submit.variables, status: submit.isPending ? "pending" as const : submit.error ? "error" as const : "success" as const, isPaused: submit.isPaused, error: submit.error } }] : []);
      return items.filter(options.filters.predicate).map(options.select);
    },
  };
});

const solve = { elapsedMs: 9_000, inspectionMs: 0, automaticPenalty: "none", penalty: "none" };
const sent = (roundId: number) => ({ code: "ABCD", roundId, elapsedMs: 9_000, inspectionMs: 0, penalty: "none" });
const open = () => {
  const { hook } = memoryLocation({ path: "/rooms/ABCD" });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const tree = () => (
    <QueryClientProvider client={client}>
      <LanguageProvider>
        <Router hook={hook}>
          <Rooms />
        </Router>
      </LanguageProvider>
    </QueryClientProvider>
  );
  const view = render(tree());
  return { ...view, client, refresh: () => view.rerender(tree()) };
};
const props = () => panel.props as PanelProps;
const submittedVars = (roundId: number) => {
  const item = submit.mutate.mock.calls.find(([v]) => v.roundId === roundId)?.[0];
  if (!item) throw new Error("fixture missing mutation");
  return item;
};
const failWith = (code: string, roundId: number) =>
  act(() => submit.options!.onError(Object.assign(new Error("x"), { data: { code } }), submittedVars(roundId)));

beforeEach(() => {
  localStorage.clear();
  submit.mutate.mockClear();
  submit.error = null;
  submit.cache = null;
  submit.realMode = false; submit.deferred.length = 0;
  submit.isPending = false;
  submit.isPaused = false;
  submit.variables = undefined;
  roomState = { ...baseRoomState, activeRound: round(1) };
  mineRooms = [];
  viewerId = 1; stateError = null; stateUpdatedAt = 1; hasRoomData = true; stateFetching = false; statePaused = false;
});
afterEach(cleanup);

describe("Phòng: rớt mạng và máy chủ lỗi không làm mất kết quả", () => {
  const confirmedRoom = (ownResult = true) => ({
    ...baseRoomState, isHost: true, canStartRound: true,
    members: [{ accountId: 1, displayName: "Fixture one", role: "player" }, { accountId: 2, displayName: "Fixture two", role: "player" }],
    players: [
      { accountId: 1, displayName: "Fixture one", currentResult: ownResult ? { elapsedMs: 10000, penalty: "none" as const } : null },
      { accountId: 2, displayName: "Fixture two", currentResult: ownResult ? null : { elapsedMs: 12000, penalty: "none" as const } },
    ],
  });
  it("reconciles only the authoritative current slot after re-entry and opens the next-round action", () => {
    const raw = JSON.stringify(solve);
    localStorage.setItem("cfop-room-pending:1:1", raw);
    localStorage.setItem("cfop-room-pending:2:1", raw);
    localStorage.setItem("cfop-room-pending:1:9", raw);
    roomState = confirmedRoom();
    const view = open();
    expect.soft(props().draft).toBeNull();
    expect.soft(localStorage.getItem("cfop-room-pending:1:1")).toBeNull();
    expect.soft(screen.queryByRole("button", { name: /Lượt tiếp|Next round/i })).toBeInTheDocument();
    expect(localStorage.getItem("cfop-room-pending:2:1")).toBe(raw);
    expect(localStorage.getItem("cfop-room-pending:1:9")).toBe(raw);
    roomState = { ...roomState, activeRound: round(2), players: roomState.players.map(player => ({ ...player, currentResult: null })) };
    stateUpdatedAt = 2; view.refresh();
    expect.soft(submit.mutate).not.toHaveBeenCalled();
  });
  it("preserves the local draft when only another player has submitted", () => {
    const raw = JSON.stringify(solve);
    localStorage.setItem("cfop-room-pending:1:1", raw);
    roomState = confirmedRoom(false);
    open();
    expect(props().draft).toMatchObject({ elapsedMs: 9000 });
    expect(localStorage.getItem("cfop-room-pending:1:1")).toBe(raw);
    expect(submit.mutate).not.toHaveBeenCalled();
  });
  it("does not consume a cached slot after temporary failure until a successful receipt", () => {
    const raw = JSON.stringify(solve);
    localStorage.setItem("cfop-room-pending:1:1", raw);
    roomState = confirmedRoom();
    stateError = Object.assign(new Error("temporary"), { data: { code: "INTERNAL_SERVER_ERROR" } });
    const view = open();
    expect(localStorage.getItem("cfop-room-pending:1:1")).toBe(raw);
    stateError = null; stateUpdatedAt = 2; view.refresh();
    expect.soft(props().draft).toBeNull();
    expect.soft(localStorage.getItem("cfop-room-pending:1:1")).toBeNull();
  });
  it("waits for a successful state read if cached receipt revalidation is pending or paused", () => {
    const raw = JSON.stringify(solve);
    localStorage.setItem("cfop-room-pending:1:1", raw);
    roomState = confirmedRoom();
    stateFetching = true;
    const view = open();
    expect(localStorage.getItem("cfop-room-pending:1:1")).toBe(raw);
    stateFetching = false; statePaused = true; view.refresh();
    expect(localStorage.getItem("cfop-room-pending:1:1")).toBe(raw);
    statePaused = false; stateUpdatedAt = 2; view.refresh();
    expect(props().draft).toBeNull();
    expect(localStorage.getItem("cfop-room-pending:1:1")).toBeNull();
  });
  it("does not consume a retained draft on terminal refusal or as spectator", () => {
    const raw = JSON.stringify(solve);
    localStorage.setItem("cfop-room-pending:1:1", raw);
    roomState = confirmedRoom();
    stateError = Object.assign(new Error("refused"), { data: { code: "FORBIDDEN" } });
    const view = open();
    expect(screen.queryByText("round-panel")).toBeNull();
    expect(localStorage.getItem("cfop-room-pending:1:1")).toBe(raw);
    stateError = null; stateUpdatedAt = 2;
    roomState = { ...confirmedRoom(), isSpectator: true };
    view.refresh();
    expect(localStorage.getItem("cfop-room-pending:1:1")).toBe(raw);
    expect(submit.mutate).not.toHaveBeenCalled();
  });
  it("vào lại giữa lượt vẫn còn lượt đã giải để nộp", () => {
    localStorage.setItem("cfop-room-pending:1:1", JSON.stringify(solve));
    open();
    expect(props().draft).toMatchObject({ elapsedMs: 9_000 });
    act(() => props().onSubmitDraft());
    expect(submit.mutate).toHaveBeenCalledWith(sent(1));
  });

  it("máy chủ lỗi khi nộp: giữ kết quả và báo lỗi cạnh nút Nộp", () => {
    localStorage.setItem("cfop-room-pending:1:1", JSON.stringify(solve));
    const view = open();
    act(() => props().onSubmitDraft());
    submit.error = Object.assign(new Error("boom"), { data: { httpStatus: 500 } });
    submit.variables = submittedVars(1);
    view.refresh();
    expect(props().submitError).not.toBe("");
    expect(props().draft).toMatchObject({ elapsedMs: 9_000 });
  });

  it("nộp bù thất bại thì lần vào sau gửi lại, kể cả khi đã tải lại trang", () => {
    localStorage.setItem("cfop-room-round:1:ABCD", "1");
    localStorage.setItem("cfop-room-pending:1:1", JSON.stringify(solve));
    roomState.activeRound = round(2);
    open();
    failWith("INTERNAL_SERVER_ERROR", 1);
    cleanup();
    submit.mutate.mockClear();
    open();
    expect(submit.mutate).toHaveBeenCalledWith(sent(1));
  });

  it("máy chủ đã từ chối hẳn thì không gửi lại mãi", () => {
    localStorage.setItem("cfop-room-round:1:ABCD", "1");
    localStorage.setItem("cfop-room-pending:1:1", JSON.stringify(solve));
    roomState.activeRound = round(2);
    open();
    failWith("CONFLICT", 1);
    expect(screen.getByText("round-panel")).toBeInTheDocument();
    cleanup();
    submit.mutate.mockClear();
    open();
    expect(submit.mutate).not.toHaveBeenCalled();
  });
  it("withdraws stale room UI after confirmed removal and never sends old draft", () => {
    localStorage.setItem("cfop-room-pending:1:1", JSON.stringify(solve));
    let view = open();
    expect(screen.getByText("round-panel")).toBeInTheDocument();
    roomState.activeRound = round(2);
    stateError = Object.assign(new Error("Bạn đã bị quản trị viên loại khỏi phòng. Lý do: fixture reason"), { data: { code: "FORBIDDEN" } });
    view.refresh();
    expect(screen.queryByText("round-panel")).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent("fixture reason");
    expect(submit.mutate).not.toHaveBeenCalled();
    expect(localStorage.getItem("cfop-room-pending:1:1")).toBe(JSON.stringify(solve));
    cleanup();
    view = open();
    expect(screen.queryByText("round-panel")).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent("fixture reason");
    stateError = Object.assign(new Error("temporary"), { data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 } });
    view.refresh();
    expect(screen.queryByText("round-panel")).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent("fixture reason");
    cleanup();
    view = open();
    expect(screen.queryByText("round-panel")).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent("fixture reason");
    expect(submit.mutate).not.toHaveBeenCalled();
    roomState.activeRound = round(1);
    stateError = null;
    stateUpdatedAt = 2;
    view.refresh();
    expect(screen.getByText("round-panel")).toBeInTheDocument();
  });
  it("clears stale deleted room but preserves ordinary prior offline draft", () => {
    localStorage.setItem("cfop-room-pending:1:1", JSON.stringify(solve));
    const view = open();
    stateError = Object.assign(new Error("temporary"), { data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 } });
    view.refresh();
    expect(screen.getByText("round-panel")).toBeInTheDocument();
    expect(props().draft).toMatchObject({ elapsedMs: 9000 });
    stateError = Object.assign(new Error("Không tìm thấy phòng thi đấu này."), { data: { code: "NOT_FOUND" } });
    view.refresh();
    expect(screen.queryByText("round-panel")).toBeNull();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
  it("keeps uncached invitation for a never-joined viewer", () => {
    hasRoomData = false;
    stateError = Object.assign(new Error("Bạn chưa tham gia phòng này."), { data: { code: "FORBIDDEN" } });
    open();
    expect(screen.getByRole("button", { name: /Tham gia thi|Join the competition/ })).toBeInTheDocument();
    expect(screen.queryByText("round-panel")).toBeNull();
  });
  it("a delayed success clears the submitting account draft, not the next account draft", async () => {
    const other = { ...solve, elapsedMs: 18000 };
    localStorage.setItem("cfop-room-pending:1:1", JSON.stringify(solve));
    localStorage.setItem("cfop-room-pending:2:1", JSON.stringify(other));
    const view = open();
    act(() => props().onSubmitDraft());
    const variables = submittedVars(1);
    viewerId = 2; roomState = { ...baseRoomState, activeRound: round(1) };
  mineRooms = []; stateUpdatedAt = 2;
    view.refresh();
    expect(props().draft).toMatchObject({ elapsedMs: 18000 });
    await act(async () => { await submit.options!.onSuccess({ success: true }, variables); });
    expect.soft(localStorage.getItem("cfop-room-pending:1:1")).toBeNull();
    expect.soft(localStorage.getItem("cfop-room-pending:2:1")).toBe(JSON.stringify(other));
    expect(props().draft).toMatchObject({ elapsedMs: 18000 });
  });
  it.each([["CONFLICT", true], ["INTERNAL_SERVER_ERROR", false]] as const)("a delayed late %s only affects the original account draft", (errorCode, clearsOriginal) => {
    const other = { ...solve, elapsedMs: 18000 };
    localStorage.setItem("cfop-room-round:1:ABCD", "1");
    localStorage.setItem("cfop-room-pending:1:1", JSON.stringify(solve));
    localStorage.setItem("cfop-room-pending:2:1", JSON.stringify(other));
    roomState.activeRound = round(2);
    const view = open();
    expect(submit.mutate).toHaveBeenCalledWith(sent(1));
    viewerId = 2; roomState = { ...baseRoomState, activeRound: round(2) }; stateUpdatedAt = 2;
    view.refresh();
    failWith(errorCode, 1);
    expect.soft(localStorage.getItem("cfop-room-pending:1:1")).toBe(clearsOriginal ? null : JSON.stringify(solve));
    expect(localStorage.getItem("cfop-room-pending:2:1")).toBe(JSON.stringify(other));
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("does not show the previous account's pending or error status for the same round", () => {
    localStorage.setItem("cfop-room-pending:1:1", JSON.stringify(solve));
    localStorage.setItem("cfop-room-pending:2:1", JSON.stringify({ ...solve, elapsedMs: 18000 }));
    const view = open();
    act(() => props().onSubmitDraft());
    submit.variables = submittedVars(1);
    submit.isPending = true;
    submit.isPaused = true;
    view.refresh();
    expect(props().submitPending).toBe(true);
    expect(props().submitPaused).toBe(true);
    viewerId = 2; roomState = { ...baseRoomState, activeRound: round(1) };
  mineRooms = []; stateUpdatedAt = 2;
    view.refresh();
    expect.soft(props().submitPending).toBe(false);
    expect.soft(props().submitPaused).toBe(false);
    submit.isPending = false;
    submit.isPaused = false;
    submit.error = Object.assign(new Error("boom"), { data: { httpStatus: 500 } });
    view.refresh();
    expect(props().submitError).toBe("");
    expect(props().draft).toMatchObject({ elapsedMs: 18000 });
  });
  it("does not dispatch an already pending round again or block the next round draft", async () => {
    localStorage.setItem("cfop-room-pending:1:1", JSON.stringify(solve));
    const view = open();
    act(() => { props().onSubmitDraft(); props().onSubmitDraft(); });
    const original = submittedVars(1);
    submit.variables = original; submit.isPending = true; submit.isPaused = true;
    view.refresh();
    expect(props().submitPending).toBe(true); expect(props().submitPaused).toBe(true);
    roomState.activeRound = round(2); stateUpdatedAt = 2; view.refresh();
    expect.soft(submit.mutate).toHaveBeenCalledTimes(1);
    act(() => props().onComplete({ elapsedMs: 18000, inspectionMs: 0, automaticPenalty: "none", phaseSplits: [] }));
    expect(props().draft).toMatchObject({ elapsedMs: 18000 });
    expect.soft(props().submitPending).toBe(false); expect.soft(props().submitPaused).toBe(false);
    act(() => { props().onSubmitDraft(); props().onSubmitDraft(); });
    expect(submit.mutate).toHaveBeenCalledTimes(2);
    expect(submit.mutate).toHaveBeenLastCalledWith({ ...sent(2), elapsedMs: 18000 });
    await act(async () => { await submit.options!.onSuccess({ success: true }, original); });
    expect(localStorage.getItem("cfop-room-pending:1:1")).toBeNull();
    expect(props().draft).toMatchObject({ elapsedMs: 18000 });
  });
  it("keeps pending old round on transient failure and retries on next entry", () => {
    localStorage.setItem("cfop-room-pending:1:1", JSON.stringify(solve));
    const view = open();
    act(() => props().onSubmitDraft());
    roomState.activeRound = round(2); stateUpdatedAt = 2; view.refresh();
    expect.soft(submit.mutate).toHaveBeenCalledTimes(1);
    failWith("INTERNAL_SERVER_ERROR", 1);
    expect(localStorage.getItem("cfop-room-pending:1:1")).toBe(JSON.stringify(solve));
    cleanup(); submit.mutate.mockClear(); open();
    expect(submit.mutate).toHaveBeenCalledExactlyOnceWith(sent(1));
  });
  it("tracks the exact active request independently of the latest observer", async () => {
    localStorage.setItem("cfop-room-round:1:ABCD", "1,2,2");
    for (const id of [1, 2, 3]) localStorage.setItem(`cfop-room-pending:1:${id}`, JSON.stringify(solve));
    roomState.activeRound = round(3);
    const view = open();
    expect.soft(submit.mutate).toHaveBeenCalledTimes(2);
    expect(submit.mutate).toHaveBeenCalledWith(sent(1));
    expect(submit.mutate).toHaveBeenCalledWith(sent(2));
    const one = submittedVars(1), two = submittedVars(2);
    act(() => { props().onSubmitDraft(); props().onSubmitDraft(); });
    const three = submittedVars(3);
    expect.soft(submit.mutate).toHaveBeenCalledTimes(3);
    const state = (mutationId: number, variables: unknown, status: "pending" | "success" | "error", isPaused = false, error: unknown = null) => ({ mutationId, state: { variables, status, isPaused, error } });
    // The active request is still paused while the observer points at an
    // independent old request's error/success (TanStack keeps all in cache).
    submit.cache = [state(1, one, "pending"), state(2, two, "error", false, new Error("old error")), state(3, three, "pending", true)];
    submit.variables = two; submit.isPending = false; submit.isPaused = false; submit.error = new Error("old error");
    view.refresh();
    expect.soft(props().submitPending).toBe(true);
    expect.soft(props().submitPaused).toBe(true);
    expect.soft(props().submitError).toBe("");
    await act(async () => { await submit.options!.onSuccess({ success: true }, one); });
    expect(localStorage.getItem("cfop-room-pending:1:1")).toBeNull();
    expect(localStorage.getItem("cfop-room-pending:1:3")).toBe(JSON.stringify(solve));
    failWith("INTERNAL_SERVER_ERROR", 3);
    submit.cache = [state(1, one, "success"), state(2, two, "error"), state(3, three, "error", false, new Error("current round error"))];
    view.refresh();
    expect(props().submitPending).toBe(false);
    expect(props().submitError).not.toBe("");
    expect(props().draft).toMatchObject({ elapsedMs: 9000 });
    act(() => props().onSubmitDraft());
    expect(submit.mutate).toHaveBeenLastCalledWith(sent(3));
    expect(submit.mutate.mock.calls.filter(([v]) => v.roundId === 3)).toHaveLength(2);
  });
  it("does not send a retained player draft while viewing as spectator", () => {
    localStorage.setItem("cfop-room-round:1:ABCD", "1");
    localStorage.setItem("cfop-room-pending:1:1", JSON.stringify(solve));
    roomState = { ...baseRoomState, activeRound: round(2), isSpectator: true };
    const view = open();
    expect.soft(submit.mutate).not.toHaveBeenCalled();
    expect(localStorage.getItem("cfop-room-pending:1:1")).toBe(JSON.stringify(solve));
    roomState = { ...roomState, isSpectator: false }; stateUpdatedAt = 2; view.refresh();
    expect(submit.mutate).toHaveBeenCalledExactlyOnceWith(sent(1));
  });
  it("keeps a real TanStack mutation pending across the round transition and retries only the failed draft", async () => {
    submit.realMode = true;
    localStorage.setItem("cfop-room-pending:1:1", JSON.stringify(solve));
    const view = open();
    try {
      act(() => { props().onSubmitDraft(); props().onSubmitDraft(); });
      await waitFor(() => expect(submit.deferred).toHaveLength(1));
      await waitFor(() => expect(props().submitPending).toBe(true));
      roomState.activeRound = round(2); stateUpdatedAt = 2; view.refresh();
      expect(props().submitPending).toBe(false);
      act(() => props().onComplete({ elapsedMs: 18000, inspectionMs: 0, automaticPenalty: "none", phaseSplits: [] }));
      act(() => { props().onSubmitDraft(); props().onSubmitDraft(); });
      await waitFor(() => expect(submit.deferred.map(entry => entry.variables.roundId)).toEqual([1, 2]));
      await waitFor(() => expect(props().submitPending).toBe(true));
      await act(async () => { submit.deferred[0].resolve({ success: true }); });
      await waitFor(() => expect(localStorage.getItem("cfop-room-pending:1:1")).toBeNull());
      expect(props().draft).toMatchObject({ elapsedMs: 18000 });
      expect(props().submitPending).toBe(true);
      await act(async () => { submit.deferred[1].reject(new Error("current round temporary error")); });
      await waitFor(() => expect(props().submitPending).toBe(false));
      expect(props().submitError).not.toBe("");
      expect(props().draft).toMatchObject({ elapsedMs: 18000 });
      act(() => props().onSubmitDraft());
      await waitFor(() => expect(submit.deferred.map(entry => entry.variables.roundId)).toEqual([1, 2, 2]));
      await waitFor(() => expect(props().submitPending).toBe(true));
      expect(props().submitError).toBe("");
      await act(async () => { submit.deferred[2].resolve({ success: true }); });
      await waitFor(() => expect(localStorage.getItem("cfop-room-pending:1:2")).toBeNull());
      await waitFor(() => expect(props().submitPending).toBe(false));
    } finally {
      view.unmount(); view.client.clear();
    }
  });
});

describe("Phòng: mở lượt mới khi còn người chưa nộp", () => {
  it("hỏi lại và nêu tên người còn thiếu, chưa bấm xác nhận thì chưa mở", () => {
    const start = idle.mutate;
    start.mockClear();
    roomState = {
      ...baseRoomState, isHost: true, canStartRound: true,
      members: [{ accountId: 1, displayName: "Fixture one", role: "player" }, { accountId: 2, displayName: "Fixture two", role: "player" }],
      players: [
        { accountId: 1, displayName: "Fixture one", currentResult: { elapsedMs: 10_000, penalty: "none" } },
        { accountId: 2, displayName: "Fixture two", currentResult: null },
      ],
    };
    open();
    act(() => screen.getByRole("button", { name: /Lượt tiếp|Next round/i }).click());
    expect(screen.getByRole("dialog")).toHaveTextContent("Fixture two");
    expect(start).not.toHaveBeenCalled();
  });

  const hostPendingRoom = () => ({
    ...baseRoomState, isHost: true, canStartRound: true,
    members: [{ accountId: 1, displayName: "Fixture one", role: "player" }, { accountId: 2, displayName: "Fixture two", role: "player" }],
    players: [
      { accountId: 1, displayName: "Fixture one", currentResult: { elapsedMs: 10_000, penalty: "none" as const } },
      { accountId: 2, displayName: "Fixture two", currentResult: null },
    ],
  });
  const next = () => screen.getByRole("button", { name: /Lượt tiếp|Next round/i });
  const confirm = (dialog: HTMLElement) => within(dialog).getByRole("button", { name: /Lượt tiếp|Next round/i });
  it("confirms exactly once while the same round remains current", () => {
    const start = idle.mutate; start.mockClear();
    roomState = hostPendingRoom(); open();
    act(() => next().click());
    expect(screen.getByRole("dialog")).toHaveTextContent("Fixture two");
    expect(start).not.toHaveBeenCalled();
    act(() => confirm(screen.getByRole("dialog")).click());
    expect(start).toHaveBeenCalledExactlyOnceWith({ code: "ABCD", expectedRound: { roomId: 1, sequence: 1 } });
  });
  it("does not allow a warning from the previous round to start another round", () => {
    const start = idle.mutate; start.mockClear();
    roomState = hostPendingRoom(); const view = open();
    act(() => next().click());
    expect(screen.getByRole("dialog")).toHaveTextContent("Fixture two");
    expect(start).not.toHaveBeenCalled();
    roomState = { ...hostPendingRoom(), activeRound: round(2), room: { ...baseRoomState.room, currentRound: 2 } };
    stateUpdatedAt = 2; view.refresh();
    const old = screen.queryByRole("dialog");
    if (old) act(() => within(old).queryByRole("button", { name: /Lượt tiếp|Next round/i })?.click());
    expect(start).not.toHaveBeenCalled();
    act(() => next().click());
    act(() => confirm(screen.getByRole("dialog")).click());
    expect(start).toHaveBeenCalledExactlyOnceWith({ code: "ABCD", expectedRound: { roomId: 1, sequence: 2 } });
  });

  it("invalidates the warning when permission is lost then restored", () => {
    const start = idle.mutate; start.mockClear();
    roomState = hostPendingRoom(); const view = open();
    act(() => next().click());
    expect(screen.getByRole("dialog")).toHaveTextContent("Fixture two");
    roomState = { ...hostPendingRoom(), canStartRound: false }; stateUpdatedAt = 2; view.refresh();
    expect(screen.queryByRole("dialog")).toBeNull();
    roomState = hostPendingRoom(); stateUpdatedAt = 3; view.refresh();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(start).not.toHaveBeenCalled();
    act(() => next().click());
    act(() => confirm(screen.getByRole("dialog")).click());
    expect(start).toHaveBeenCalledExactlyOnceWith({ code: "ABCD", expectedRound: { roomId: 1, sequence: 1 } });
  });
  it("does not re-use the old warning after an account switch", () => {
    const start = idle.mutate; start.mockClear();
    roomState = hostPendingRoom(); const view = open();
    act(() => next().click());
    expect(screen.getByRole("dialog")).toHaveTextContent("Fixture two");
    viewerId = 2; stateUpdatedAt = 2; view.refresh();
    expect(screen.queryByRole("dialog")).toBeNull();
    viewerId = 1; stateUpdatedAt = 3; view.refresh();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(start).not.toHaveBeenCalled();
  });

  it("starts an unopened room with an explicit expected sequence zero", () => {
    const start = idle.mutate; start.mockClear();
    roomState = { ...hostPendingRoom(), activeRound: null, room: { ...baseRoomState.room, currentRound: 0, status: "waiting" }, players: [] };
    open();
    act(() => props().onStartRound());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(start).toHaveBeenCalledExactlyOnceWith({code:"ABCD",expectedRound:{roomId:1,sequence:0}});
  });
  it("sends the displayed round when every player has submitted without a warning", () => {
    const start = idle.mutate; start.mockClear();
    const state = hostPendingRoom();
    roomState = { ...state, players: state.players.map(p => ({...p,currentResult:{elapsedMs:10_000,penalty:"none" as const}})) };
    open();
    act(() => props().onStartRound());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(start).toHaveBeenCalledExactlyOnceWith({code:"ABCD",expectedRound:{roomId:1,sequence:1}});
  });
});

describe("MBLD live room results", () => {
  it("puts a timed-out high raw score after valid submitted results while waiting for another player", () => {
    const player = (accountId: number, solved: number, elapsedMs: number) => {
      const result = multiBlindResult({ attempted: 5, solved }, elapsedMs);
      return { accountId, displayName: `P${accountId}`, currentResult: { elapsedMs, penalty: result.valid ? "none" as const : "DNF" as const, multiBlindScore: result.score } };
    };
    roomState = {
      ...baseRoomState,
      room: { ...baseRoomState.room, eventId: "333mbf", multiBlindCubes: 5, format: "free" },
      roundLimit: null,
      members: [1,2,3,4].map(accountId=>({ accountId, displayName: `P${accountId}`, role: "player" })),
      players: [player(1,5,3_001_000),player(2,4,100_000),player(3,3,60_000),{accountId:4,displayName:"P4",currentResult:null}],
    };
    open();
    expect(props().submitted).toBe(true);
    expect(props().roundResults?.map(p=>p.accountId)).toEqual([2,3,1]);
    expect(props().roundResults?.at(-1)).toMatchObject({accountId:1,label:"DNF",mine:true});
    expect(props().waitingNames).toEqual(["P4"]);
  });
});


describe("Finished room rematch navigation", () => {
  it("shows the copied room, not another event with the same room name", () => {
    roomState = { ...baseRoomState, room: { ...baseRoomState.room, status: "finished" }, activeRound: null };
    const copy = { ...roomState.room, id: 2, code: "EFGH", name: `${roomState.room.name} · Đấu lại`, status: "waiting", createdAt: new Date("2026-12-29T02:00:00Z") };
    mineRooms = [{ room: { ...copy, id: 3, code: "IJKL", eventId: "222" } }];
    const view = open();
    expect.soft(screen.queryByRole("link", { name: /Vào phòng đấu lại|Join the rematch/i })).not.toBeInTheDocument();
    mineRooms.push({ room: copy }); view.refresh();
    expect(screen.getByRole("link", { name: /Vào phòng đấu lại|Join the rematch/i })).toHaveAttribute("href", "/rooms/EFGH");
  });
});
