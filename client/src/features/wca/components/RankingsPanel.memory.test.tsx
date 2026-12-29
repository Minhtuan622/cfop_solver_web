import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pickOption } from "@/test/pickView";
import { RankingsPanel } from "./RankingsPanel";

const entries = Array.from({ length: 120 }, (_, i) => ({ rank: i + 1, personId: `2020TEST${i}`, name: `Người ${i + 1}`, countryIso2: "VN", best: 500 + i }));

vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
  wca: {
    exportRanking: { useQuery: () => ({ data: { entries } }) },
    exportMeta: { useQuery: () => ({ data: { exportDate: "2026-12-25T00:00:00Z" } }) },
    countries: { useQuery: () => ({ data: [{ iso2: "VN", name: "Vietnam", continentId: "_Asia" }] }) },
    search: { useQuery: () => ({}) },
    recordDetail: { useQuery: () => ({}) },
  },
}));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));

beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  window.history.replaceState(null, "", "/wca?tab=rankings");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("RankingsPanel", () => {
  it("ghi rõ trên bảng: môn, loại kết quả, phạm vi và ngày của số liệu", () => {
    render(<RankingsPanel />);
    expect(screen.getByText(/· Vietnam · số liệu WCA tính đến 2026-12-25/)).toHaveTextContent(/3x3x3.*Single|3x3x3.*Đơn|Single|Đơn/);
  });

  it("mở một người rồi quay lại vẫn đúng bộ lọc, số hàng đã mở và chỗ cuộn", () => {
    const { unmount } = render(<RankingsPanel />);
    pickOption("Loại kết quả", /Average|Trung bình/);
    fireEvent.click(screen.getByRole("button", { name: /Xem thêm/ }));
    expect(screen.getByText("Người 100")).toBeInTheDocument();
    Object.defineProperty(window, "scrollY", { value: 640, configurable: true });
    const link = screen.getByRole("link", { name: "Người 90" });
    link.addEventListener("click", event => event.preventDefault());
    fireEvent.click(link);
    const entry = window.history.state;
    unmount();
    window.history.replaceState(entry, "", "/wca?tab=rankings");
    render(<RankingsPanel />);
    expect(screen.getByRole("combobox", { name: "Loại kết quả" })).toHaveTextContent(/Average|Trung bình/);
    expect(screen.getByText("Người 100")).toBeInTheDocument();
    expect(window.scrollTo).toHaveBeenCalledWith(0, 640);
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  });
});
