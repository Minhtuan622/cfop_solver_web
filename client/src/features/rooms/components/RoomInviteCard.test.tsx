// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { RoomInviteCard } from "./RoomInviteCard";

const room = { name: "Tối nay đua", eventId: "333", format: "ao5", hostName: "Lan", playerCount: 1, closed: null };
const card = (props: Partial<Parameters<typeof RoomInviteCard>[0]>) => (
  <RoomInviteCard code="ABC123" preview={room} missing={false} error="" joinPending={false} spectatePending={false} onJoin={vi.fn()} onSpectate={vi.fn()} {...props} />
);
const show = (node: React.ReactNode) => render(<LanguageProvider>{node}</LanguageProvider>);

describe("RoomInviteCard", () => {
  afterEach(cleanup);
  it("nói rõ phòng nào, của ai", () => {
    show(card({}));
    expect(screen.getByRole("heading", { name: "Tối nay đua" })).toBeInTheDocument();
    expect(screen.getByText(/Chủ phòng: Lan/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tham gia thi" })).toBeInTheDocument();
  });

  it("phòng đã bắt đầu thì không mời bấm vào thi nữa", () => {
    show(card({ preview: { ...room, closed: "started" } }));
    expect(screen.queryByRole("button", { name: "Tham gia thi" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Theo dõi trực tiếp" })).toBeInTheDocument();
  });

  it("mã sai thì báo không tìm thấy và chỉ lối nhập mã khác", () => {
    show(card({ preview: undefined, missing: true }));
    expect(screen.getByRole("heading", { name: "Không tìm thấy phòng ABC123" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nhập mã khác" })).toHaveAttribute("href", "/rooms");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
