import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Play from "./Play";
import { PLAY_PATTERNS } from "@/features/play/lib/patterns";

vi.mock("@/components/common/Cube3DGuide", () => ({ Cube3DGuide: () => <div data-testid="cube" /> }));
vi.mock("@/features/play/components/PlayHistoryPanel", () => ({ PlayHistoryPanel: () => null }));
vi.mock("@/features/play/components/PlayKeysPanel", () => ({ PlayKeysPanel: () => null }));

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/play");
});
afterEach(cleanup);

describe("Play: hoa văn", () => {
  it("mở tab Hoa văn và liệt kê mọi hoa văn", () => {
    render(<Play />);
    fireEvent.click(screen.getByRole("tab", { name: "Hoa văn" }));
    const list = screen.getByRole("list", { name: "Danh sách hoa văn" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(PLAY_PATTERNS.length);
  });

  it("lọc theo mức dễ chỉ giữ hoa văn tối đa 10 nước", () => {
    render(<Play />);
    fireEvent.click(screen.getByRole("tab", { name: "Hoa văn" }));
    fireEvent.click(screen.getByRole("button", { name: "Dễ" }));
    const list = screen.getByRole("list", { name: "Danh sách hoa văn" });
    const items = within(list).getAllByRole("listitem");
    expect(items.length).toBeGreaterThan(0);
    expect(items.length).toBeLessThan(PLAY_PATTERNS.length);
    expect(within(list).queryByText("Superflip")).toBeNull();
  });

  it("chọn một thẻ thì hiện chi tiết và cập nhật link ?pattern=", () => {
    render(<Play />);
    fireEvent.click(screen.getByRole("tab", { name: "Hoa văn" }));
    fireEvent.click(screen.getByRole("button", { name: /Bàn cờ/ }));
    expect(screen.getByRole("region", { name: "Bàn cờ" })).toBeInTheDocument();
    expect(window.location.search).toBe("?pattern=checkerboard");
  });

  it("link ?pattern=<id> mở thẳng đúng hoa văn, không cần đăng nhập", () => {
    window.history.replaceState(null, "", "/play?pattern=superflip");
    render(<Play />);
    expect(screen.getByRole("tab", { name: "Hoa văn", selected: true })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Superflip" })).toBeInTheDocument();
  });

  it("id lạ trong link bị bỏ qua và mở chế độ tự do", () => {
    window.history.replaceState(null, "", "/play?pattern=khong-co");
    render(<Play />);
    expect(screen.getByRole("tab", { name: "Tự do", selected: true })).toBeInTheDocument();
  });

  it("'Làm trên Rubik ảo' về chế độ tự do và hiện đích", () => {
    window.history.replaceState(null, "", "/play?pattern=checkerboard");
    render(<Play />);
    fireEvent.click(screen.getByRole("button", { name: "Làm trên Rubik ảo" }));
    expect(screen.getByRole("tab", { name: "Tự do", selected: true })).toBeInTheDocument();
    expect(screen.getByText("Đích: Bàn cờ")).toBeInTheDocument();
    expect(window.location.search).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Bỏ đích" }));
    expect(screen.queryByText("Đích: Bàn cờ")).toBeNull();
  });
});
