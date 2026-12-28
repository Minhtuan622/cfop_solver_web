import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { RoomRoundPanel } from "@/features/rooms";
import Rooms from "./Rooms";

type PanelProps = Parameters<typeof RoomRoundPanel>[0];
const panel = vi.hoisted(() => ({ props: null as unknown }));
const submit = vi.hoisted(() => ({
  mutate: vi.fn(),
  isPending: false,
  isPaused: false,
  error: null as unknown,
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
  room: { id: 1, code: "ABCD", name: "Phòng thử", eventId: "333", format: "ao5", status: "active", currentRound: 1, multiBlindCubes: 2 },
  activeRound: round(1),
  canStartRound: false,
  isHost: false,
  isModerator: false,
  isSpectator: false,
  members: [],
  players: [],
  messages: [],
  moderationLogs: [],
  onlineSpectators: [],
  onlineSpectatorCount: 0,
  integrityFlags: [],
  standings: [],
  roundLimit: 5,
};
let roomState = { ...baseRoomState };
let viewerId = 1;
let stateError: Error | null = null;
let stateUpdatedAt = 1;
let hasRoomData = true;
const idle = { mutate: vi.fn(), reset: vi.fn(), isPending: false };
vi.mock("@/lib/trpc", async () =>
  (await import("@/test/trpcMock")).trpcModule({
    cfopAccount: { me: { useQuery: () => ({ data: { id: viewerId } }) } },
    competition: {
      preview: { useQuery: () => ({ data: undefined }) },
      state: { useQuery: () => ({ data: hasRoomData ? roomState : undefined, isLoading: false, isError: Boolean(stateError), error: stateError, dataUpdatedAt: stateUpdatedAt }) },
      listMine: { useQuery: () => ({ data: [] }) },
      ...Object.fromEntries(
        ["create", "delete", "finish", "grantModerator", "join", "leave", "rematch", "removeSpectator", "revokeModerator", "sendMessage", "spectate", "startRound"].map(name => [name, { useMutation: () => idle }])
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
vi.mock("@tanstack/react-query", async importOriginal =>
  (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>())
);

const solve = { elapsedMs: 9_000, inspectionMs: 0, automaticPenalty: "none", penalty: "none" };
const sent = (roundId: number) => ({ code: "ABCD", roundId, elapsedMs: 9_000, inspectionMs: 0, penalty: "none" });
const open = () => {
  const { hook } = memoryLocation({ path: "/rooms/ABCD" });
  const tree = () => (
    <LanguageProvider>
      <Router hook={hook}>
        <Rooms />
      </Router>
    </LanguageProvider>
  );
  const view = render(tree());
  return { ...view, refresh: () => view.rerender(tree()) };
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
  submit.isPending = false;
  submit.isPaused = false;
  submit.variables = undefined;
  roomState = { ...baseRoomState, activeRound: round(1) };
  viewerId = 1; stateError = null; stateUpdatedAt = 1; hasRoomData = true;
});
afterEach(cleanup);

describe("Phòng: rớt mạng và máy chủ lỗi không làm mất kết quả", () => {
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
    viewerId = 2; roomState = { ...baseRoomState, activeRound: round(1) }; stateUpdatedAt = 2;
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
    viewerId = 2; roomState = { ...baseRoomState, activeRound: round(1) }; stateUpdatedAt = 2;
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
});
