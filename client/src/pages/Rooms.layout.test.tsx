import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { LanguageProvider } from "@/contexts/LanguageContext";
import Rooms from "./Rooms";

vi.mock("@/features/rooms", async importOriginal => ({
  ...(await importOriginal<typeof import("@/features/rooms")>()),
  RoomRoundPanel: () => <div>round-panel</div>,
  RoomSidebar: () => <div>players-and-chat</div>,
  RoomSidebarSheet: () => null,
  useRoomEvents: () => undefined,
}));

const idle = { mutate: vi.fn(), reset: vi.fn(), isPending: false };
const submit = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false }));
const roomState = {
  room: { id: 1, code: "ABCD", name: "Phòng thử", eventId: "333", format: "ao5", status: "open", currentRound: 0, multiBlindCubes: null },
  activeRound: null,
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
  roundLimit: null,
};
vi.mock("@/lib/trpc", async () =>
  (await import("@/test/trpcMock")).trpcModule({
    cfopAccount: { me: { useQuery: () => ({ data: { id: 1 } }) } },
    competition: {
      preview: { useQuery: () => ({ data: undefined }) },
      state: { useQuery: () => ({ data: roomState, isLoading: false }) },
      listMine: { useQuery: () => ({ data: [] }) },
      ...Object.fromEntries(
        ["create", "delete", "finish", "grantModerator", "join", "leave", "rematch", "removeSpectator", "revokeModerator", "guestJoin", "removePlayer", "setAllowGuests", "sendMessage", "spectate", "startRound"].map(name => [name, { useMutation: () => idle }])
      ),
      submit: { useMutation: () => submit },
    },
  })
);
vi.mock("@tanstack/react-query", async importOriginal => ({
  ...(await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()),
  useMutationState: () => [],
}));

const renderRoom = () => {
  const { hook } = memoryLocation({ path: "/rooms/ABCD" });
  return render(
    <LanguageProvider>
      <Router hook={hook}>
        <Rooms />
      </Router>
    </LanguageProvider>
  );
};

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("Phòng bố cục tùy chỉnh", () => {
  it("shows the players and chat column by default", () => {
    renderRoom();
    expect(screen.getByText("round-panel")).toBeInTheDocument();
    expect(screen.getByText("players-and-chat")).toBeInTheDocument();
  });

  it("focus hides the column and lets the round panel take the full width", () => {
    localStorage.setItem("cfop-layout-v1", JSON.stringify({ rooms: { preset: "focus", overrides: {}, order: [] } }));
    renderRoom();
    expect(screen.queryByText("players-and-chat")).toBeNull();
    expect(screen.getByText("round-panel").closest("section")).toHaveClass("col-span-12");
    expect(screen.getByText("round-panel").closest("section")).not.toHaveClass("lg:col-span-8");
  });
});

describe("Phòng: lượt giải xong chưa bấm nộp", () => {
  it("tự nộp khi chủ phòng mở scramble mới", () => {
    const round = (id: number) => ({ id, sequence: id, scramble: "R", scrambleBundle: ["R"] });
    Object.assign(roomState, { activeRound: round(1) });
    localStorage.setItem("cfop-room-pending:1:1", JSON.stringify({ elapsedMs: 12_000, inspectionMs: 0, automaticPenalty: "none", penalty: "+2" }));
    const { hook } = memoryLocation({ path: "/rooms/ABCD" });
    const tree = () => (
      <LanguageProvider>
        <Router hook={hook}>
          <Rooms />
        </Router>
      </LanguageProvider>
    );
    const view = render(tree());
    expect(submit.mutate).not.toHaveBeenCalled();
    Object.assign(roomState, { activeRound: round(2) });
    view.rerender(tree());
    expect(submit.mutate).toHaveBeenCalledWith({ code: "ABCD", roundId: 1, elapsedMs: 12_000, inspectionMs: 0, penalty: "+2" });
    Object.assign(roomState, { activeRound: null });
  });

  it("tải lại trang sau khi đã sang lượt mới vẫn nộp lượt còn chờ", () => {
    Object.assign(roomState, { activeRound: { id: 2, sequence: 2, scramble: "R", scrambleBundle: ["R"] } });
    localStorage.setItem("cfop-room-round:1:ABCD", "1");
    localStorage.setItem("cfop-room-pending:1:1", JSON.stringify({ elapsedMs: 9_000, inspectionMs: 0, automaticPenalty: "none", penalty: "none" }));
    submit.mutate.mockClear();
    renderRoom();
    expect(submit.mutate).toHaveBeenCalledWith({ code: "ABCD", roundId: 1, elapsedMs: 9_000, inspectionMs: 0, penalty: "none" });
    Object.assign(roomState, { activeRound: null });
  });
});
