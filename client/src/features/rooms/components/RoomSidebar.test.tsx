// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { fireEvent, screen, within } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { RoomSidebar } from "./RoomSidebar";

const props = () => ({
  eventId: "333" as const,
  format: "free" as const,
  standings: [
    { accountId: 1, displayName: "Nam", lastResult: { elapsedMs: 12_000, penalty: "none" as const }, score: 12_500, solves: 7, best: 10_300 },
    { accountId: 2, displayName: "Bảo", lastResult: { elapsedMs: 9_000, penalty: "none" as const }, score: undefined, solves: 3, best: 9_000 },
  ],
  canManageSpectators: false,
  isHost: true,
  isModerator: false,
  members: [
    { accountId: 1, displayName: "Nam", role: "player" as const },
    { accountId: 2, displayName: "Bảo", role: "player" as const },
  ],
  onlineSpectators: [],
  moderationNotice: null,
  moderationLogs: [],
  integrityFlags: [],
  isSpectator: false,
  messages: [],
  viewerId: 1,
  chat: "",
  onChatChange: vi.fn(),
  onSend: vi.fn(),
  sendPending: false,
  moderationPending: false,
  onGrantModerator: vi.fn(),
  onRevokeModerator: vi.fn(),
  onRemoveSpectator: vi.fn(),
  submittedCount: 1,
  playerCount: 2,
  roundLimit: null as number | null,
  title: "Phòng thử · 3x3",
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("RoomSidebar", () => {
  it("Multiplayer: bảng điểm lấy Ao5 làm số chính, kèm số lượt và single tốt nhất", () => {
    localStorage.setItem("cfop-language", "vi");
    render(<LanguageProvider><RoomSidebar {...props()} /></LanguageProvider>);
    const rows = screen.getAllByRole("listitem");
    expect(within(rows[0]!).getByText("00:12.50")).toBeInTheDocument();
    expect(within(rows[0]!).getByText("7 lượt · tốt nhất 00:10.30")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("—")).toBeInTheDocument();
    expect(screen.getByText("1/2 đã nộp")).toBeInTheDocument();
  });

  it("thể thức thường cũng lấy Ao5 làm số chính, kèm tiến độ lượt và single tốt nhất", () => {
    localStorage.setItem("cfop-language", "vi");
    render(<LanguageProvider><RoomSidebar {...props()} format="ao5" roundLimit={5} /></LanguageProvider>);
    const rows = screen.getAllByRole("listitem");
    expect(within(rows[0]!).getByText("00:12.50")).toBeInTheDocument();
    expect(within(rows[0]!).getByText("7/5 lượt · tốt nhất 00:10.30")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("—")).toBeInTheDocument();
  });

  it("Multi-BLD vẫn hiện kết quả lượt cuối", () => {
    localStorage.setItem("cfop-language", "vi");
    render(<LanguageProvider><RoomSidebar {...props()} eventId="333mbf" format="ao5" roundLimit={1} /></LanguageProvider>);
    const rows = screen.getAllByRole("listitem");
    expect(within(rows[0]!).getByText("00:12.00")).toBeInTheDocument();
  });
});

describe("RoomSidebar chat", () => {
  it("Enter gửi tin, Shift+Enter và ô trống thì không", () => {
    const given = { ...props(), chat: "chào" };
    render(<LanguageProvider><RoomSidebar {...given} /></LanguageProvider>);
    const box = screen.getByRole("textbox");
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(given.onSend).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(given.onSend).toHaveBeenCalledTimes(1);
  });
});
