import { cleanup, render, screen } from "@testing-library/react";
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
    expect(screen.getByText(new RegExp(`${TWO_BY_TWO_COUNTS.cll} trường hợp`))).toBeTruthy();
  });
});
