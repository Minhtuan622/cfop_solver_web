import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/solverRuntime", () => ({
  listLastLayerCasesInBrowser: () => Promise.resolve([]),
}));

import { LastLayerCatalogPage } from "./LastLayerCatalogPage";
import { TWO_BY_TWO_COUNTS } from "@/features/twoByTwo";

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("LastLayerCatalogPage", () => {
  it("shows the puzzle and set pickers above the ZBLL/1LLL catalog by default", () => {
    window.history.replaceState(null, "", "/learn/catalog");
    render(<LastLayerCatalogPage />);
    expect(screen.getByRole("combobox", { name: "Loại khối" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Bộ công thức" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Tầng cuối · Danh mục" })).toBeTruthy();
  });

  it("opens the catalog of another event from ?set=", () => {
    window.history.replaceState(null, "", "/learn/catalog?set=222-cll");
    render(<LastLayerCatalogPage />);
    expect(screen.getByRole("region", { name: "Danh mục 2×2" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Bộ công thức" }).textContent).toContain(
      `CLL · ${TWO_BY_TWO_COUNTS.cll}`
    );
    // Hàng trên cùng chỉ còn ô chọn, ô tìm và hai nút tròn; các bộ lọc nằm trong bảng lọc.
    expect(screen.getByRole("button", { name: "Bộ lọc" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tất cả trường hợp" })).toBeNull();
  });

  it("tìm không thấy thì chỉ sang bộ cùng loại khối và giữ từ đang tìm", () => {
    window.history.replaceState(null, "", "/learn/catalog");
    render(<LastLayerCatalogPage />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "T perm" } });
    fireEvent.click(screen.getByRole("button", { name: /khớp ở bộ CFOP/ }));
    expect(screen.getByRole("region", { name: "Danh mục CFOP 3×3" })).toBeTruthy();
    expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("T perm");
  });
});
