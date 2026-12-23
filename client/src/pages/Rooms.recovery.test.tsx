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
  options: null as null | { onError: (error: unknown, variables: { roundId: number }) => void },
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
const roomState = {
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
const idle = { mutate: vi.fn(), reset: vi.fn(), isPending: false };
vi.mock("@/lib/trpc", async () =>
  (await import("@/test/trpcMock")).trpcModule({
    cfopAccount: { me: { useQuery: () => ({ data: { id: 1 } }) } },
    competition: {
      preview: { useQuery: () => ({ data: undefined }) },
      state: { useQuery: () => ({ data: roomState, isLoading: false }) },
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
  return render(
    <LanguageProvider>
      <Router hook={hook}>
        <Rooms />
      </Router>
    </LanguageProvider>
  );
};
const props = () => panel.props as PanelProps;
const failWith = (code: string, roundId: number) =>
  act(() => submit.options!.onError(Object.assign(new Error("x"), { data: { code } }), { roundId }));

beforeEach(() => {
  localStorage.clear();
  submit.mutate.mockClear();
  submit.error = null;
  submit.variables = undefined;
  roomState.activeRound = round(1);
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
    submit.error = Object.assign(new Error("boom"), { data: { httpStatus: 500 } });
    submit.variables = { roundId: 1 };
    open();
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
});
