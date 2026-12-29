import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { SearchFilterBar } from "./SearchFilterBar";

function mockPhone(matches: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

function renderBar(props: Partial<Parameters<typeof SearchFilterBar>[0]> = {}) {
  const onQueryChange = vi.fn();
  const onReset = vi.fn();
  render(
    <LanguageProvider>
      <SearchFilterBar
        query="oll"
        onQueryChange={onQueryChange}
        searchLabel="Tìm ca"
        activeCount={1}
        onReset={onReset}
        {...props}
      >
        <button type="button">Bộ lọc mẫu</button>
      </SearchFilterBar>
    </LanguageProvider>
  );
  return { onQueryChange, onReset };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("SearchFilterBar", () => {
  it("shows search and filters inline on wide screens, with clear and reset", () => {
    mockPhone(false);
    const { onQueryChange, onReset } = renderBar();
    const input = screen.getByRole("searchbox", { name: "Tìm ca" });
    fireEvent.change(input, { target: { value: "pll" } });
    expect(onQueryChange).toHaveBeenLastCalledWith("pll");
    fireEvent.click(screen.getByRole("button", { name: /Xóa nội dung tìm|Clear search/ }));
    expect(onQueryChange).toHaveBeenLastCalledWith("");
    expect(screen.getByRole("button", { name: "Bộ lọc mẫu" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Đặt lại bộ lọc|Reset filters/ }));
    expect(onReset).toHaveBeenCalled();
  });

  it("điện thoại: tóm tắt đang lọc gì, nút lọc nói số điều kiện và đặt lại ngay tại chỗ", () => {
    mockPhone(true);
    const { onReset } = renderBar({ activeCount: 2, summary: "Tháng 12 2026 · Việt Nam", filtersLabel: "Bộ lọc lịch giải" });
    expect(screen.getByText("Tháng 12 2026 · Việt Nam")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Bộ lọc lịch giải, 2 điều kiện đang bật" }).parentElement?.textContent).toContain("2");
    fireEvent.click(screen.getByRole("button", { name: /Đặt lại bộ lọc|Reset filters/ }));
    expect(onReset).toHaveBeenCalled();
  });

  it("hides reset when no filter is active", () => {
    mockPhone(false);
    renderBar({ activeCount: 0 });
    expect(screen.queryByRole("button", { name: /Đặt lại bộ lọc|Reset filters/ })).toBeNull();
  });

  it("collapses filters behind a button on phones", () => {
    mockPhone(true);
    renderBar();
    expect(screen.queryByRole("button", { name: "Bộ lọc mẫu" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^(Bộ lọc|Filters)$/ }));
    expect(screen.getByRole("button", { name: "Bộ lọc mẫu" })).toBeTruthy();
  });

  it("keeps filters inline on phones when collapseOnPhone is false", () => {
    mockPhone(true);
    renderBar({ collapseOnPhone: false });
    expect(screen.getByRole("button", { name: "Bộ lọc mẫu" })).toBeTruthy();
  });

  it("renders a filter-only bar without a search box", () => {
    mockPhone(false);
    renderBar({ onQueryChange: undefined, query: undefined });
    expect(screen.queryByRole("searchbox")).toBeNull();
  });
});
