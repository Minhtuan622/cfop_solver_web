import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { useDeskLayout, type DeskColumn, type DeskPanelDef } from "@/lib/deskLayout";
import { readLayoutStore } from "@/lib/layoutPrefs";
import { DeskLayout, deskTemplate } from "./DeskLayout";

const defs: DeskPanelDef[] = [{ id: "main", locked: true }, { id: "stats" }, { id: "board" }];
const defaults: DeskColumn[] = [
  { span: 5, ids: ["main"] },
  { span: 7, ids: ["stats", "board"] },
];

function Page() {
  const desk = useDeskLayout("test-page", defs, defaults);
  return (
    <>
      <button type="button" onClick={desk.startEditing}>edit</button>
      {desk.custom ? (
        <DeskLayout
          controls={desk}
          panels={[
            { id: "main", label: "Main", locked: true, node: <p>main content</p> },
            { id: "stats", label: "Stats", node: <p>stats content</p> },
            { id: "board", label: "Board", node: <p>board content</p> },
          ]}
        />
      ) : (
        <p>old layout</p>
      )}
    </>
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: true,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("DeskLayout", () => {
  it("builds the grid from the column widths", () => {
    expect(deskTemplate([5, 7])).toBe("minmax(0,5fr) minmax(0,7fr)");
  });

  it("keeps the page's own layout until the user edits it", () => {
    render(
      <LanguageProvider>
        <Page />
      </LanguageProvider>
    );
    expect(screen.getByText("old layout")).toBeInTheDocument();
  });

  it("hides a block, saves, and draws the saved columns", async () => {
    const { container } = render(
      <LanguageProvider>
        <Page />
      </LanguageProvider>
    );
    fireEvent.click(screen.getByText("edit"));
    const toolbar = await screen.findByRole("toolbar");
    expect(toolbar).toBeInTheDocument();
    // Khối chính không có nút ẩn.
    expect(container.querySelector('[data-desk-panel="main"] button[aria-label="Ẩn Main"], [data-desk-panel="main"] button[aria-label="Hide Main"]')).toBeNull();
    const hideStats = container.querySelector<HTMLButtonElement>('[data-desk-panel="stats"] button[aria-label="Ẩn Stats"], [data-desk-panel="stats"] button[aria-label="Hide Stats"]');
    expect(hideStats).not.toBeNull();
    fireEvent.click(hideStats!);
    expect(container.querySelector('[data-desk-panel="stats"]')).toBeNull();

    const done = [...toolbar.querySelectorAll("button")].at(-1)!;
    fireEvent.click(done);

    expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
    const columns = container.querySelectorAll("[data-desk-column]");
    expect(columns).toHaveLength(2);
    expect(screen.queryByText("stats content")).not.toBeInTheDocument();
    expect(screen.getByText("board content")).toBeInTheDocument();
    const stored = readLayoutStore()["test-page"] as { desk?: { hidden: string[] } };
    expect(stored.desk?.hidden).toEqual(["stats"]);
  });

  it("cancel leaves the page as it was", async () => {
    render(
      <LanguageProvider>
        <Page />
      </LanguageProvider>
    );
    fireEvent.click(screen.getByText("edit"));
    const toolbar = await screen.findByRole("toolbar");
    const cancel = [...toolbar.querySelectorAll("button")].at(-2)!;
    fireEvent.click(cancel);
    expect(screen.getByText("old layout")).toBeInTheDocument();
    expect(readLayoutStore()["test-page"]).toBeUndefined();
  });
});
