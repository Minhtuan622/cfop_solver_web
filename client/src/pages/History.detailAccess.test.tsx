import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import History from "./History";

const base: SolveHistoryEntry = {
  id: "target", createdAt: 1_700_000_000_000, input: "R U", inputKind: "scramble",
  elapsedMs: 12_340, inspectionMs: 0, penalty: "none", solution: "", moves: 0,
  note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual",
};
const history = JSON.stringify([base, {
  ...base, id: "other", createdAt: base.createdAt + 60_000, input: "F R", elapsedMs: 20_010,
}]);

function setMedia(device: "phone" | "tablet" | "desktop") {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(min-width: 64rem)" ? device !== "phone"
      : query === "(min-width: 64rem) and (pointer: fine)" ? device === "desktop"
      : query.includes("max-width: 39.9375rem") ? device === "phone" : false,
    media: query, onchange: null, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
  }));
}

function openHistory(layout?: unknown) {
  if (layout) localStorage.setItem("cfop-layout-v1", JSON.stringify({ history: layout }));
  render(<LanguageProvider><History /></LanguageProvider>);
  return within(screen.getByRole("region", { name: /Solve list/ })).getByRole("button", { name: /^12\.34/ });
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("cfop-language", "en");
  localStorage.setItem("cfop-solve-history-v1", history);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("History solve detail access", () => {
  it.each(["phone", "tablet", "desktop"] as const)(
    "%s opens a hidden/unavailable panel as a dismissible dialog and returns keyboard focus",
    async device => {
      setMedia(device);
      const user = userEvent.setup();
      const row = openHistory({ preset: "balanced", overrides: { detail: false } });
      expect(row).toHaveAttribute("aria-haspopup", "dialog");
      expect(screen.queryByRole("region", { name: "Solve details" })).not.toBeInTheDocument();
      row.focus();
      await user.keyboard("{Enter}");
      const dialog = await screen.findByRole("dialog", { name: "Solve details" });
      expect(within(dialog).getByRole("link", { name: "Compare video" })).toHaveAttribute("href", "/video#solve=target");
      expect(screen.getAllByTestId("history-video-preview")).toHaveLength(1);
      await user.click(within(dialog).getByRole("button", { name: "Close details" }));
      await waitFor(() => expect(row).toHaveFocus());
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      await user.keyboard("{Enter}");
      await screen.findByRole("dialog", { name: "Solve details" });
      await user.keyboard("{Escape}");
      await waitFor(() => expect(row).toHaveFocus());
      expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
    },
  );

  it.each(["tablet", "desktop"] as const)(
    "%s with a visible detail panel provides the chosen row inline (no duplicate dialog)",
    async device => {
      setMedia(device);
      const user = userEvent.setup();
      const layout = device === "desktop"
        ? { desk: { columns: [{ span: 7, ids: ["summary", "list", "phase"] }, { span: 5, ids: ["detail"] }], hidden: [] } }
        : { preset: "balanced" };
      const row = openHistory(layout);
      expect(row).not.toHaveAttribute("aria-haspopup");
      row.focus();
      await user.keyboard("{Enter}");
      const panel = screen.getByRole("region", { name: "Solve details" });
      expect(within(panel).getByRole("link", { name: "Compare video" })).toHaveAttribute("href", "/video#solve=target");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getAllByTestId("history-video-preview")).toHaveLength(1);
      expect(row).toHaveFocus();
    },
  );

  it("uses the dialog when a saved desktop custom layout hides details", async () => {
    setMedia("desktop");
    const user = userEvent.setup();
    const row = openHistory({
      desk: { columns: [{ span: 7, ids: ["summary", "phase"] }, { span: 5, ids: ["list"] }], hidden: ["detail"] },
    });
    await user.click(row);
    expect(within(await screen.findByRole("dialog", { name: "Solve details" })).getByRole("link", { name: "Compare video" }))
      .toHaveAttribute("href", "/video#solve=target");
  });
});
