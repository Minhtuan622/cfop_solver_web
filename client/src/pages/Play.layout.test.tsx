import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Play from "./Play";

vi.mock("@/components/common/Cube3DGuide", () => ({ Cube3DGuide: () => null }));
vi.mock("@/features/play/components/PlayCubeOverlay", () => ({ PlayCubeOverlay: () => null }));
vi.mock("@/features/play/components/PlayMovePad", () => ({ PlayMovePad: () => null }));
vi.mock("@/features/play/components/PlayRacePanel", () => ({ PlayRacePanel: () => null }));
vi.mock("@/features/play/components/PlayClearDialog", () => ({ PlayClearDialog: () => null }));
vi.mock("@/features/play/components/PlayHistoryPanel", () => ({ PlayHistoryPanel: () => <div data-testid="history-panel" /> }));
vi.mock("@/features/play/components/PlayKeysPanel", () => ({ PlayKeysPanel: () => <div data-testid="keys-panel" /> }));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const setLayout = (value: unknown) => localStorage.setItem("cfop-layout-v1", JSON.stringify({ play: value }));
const panels = () => ({ history: screen.queryAllByTestId("history-panel").length, keys: screen.queryAllByTestId("keys-panel").length });

describe("Play bố cục tùy chỉnh", () => {
  it("shows both side panels by default", () => {
    render(<Play />);
    expect(panels().history).toBeGreaterThan(0);
    expect(panels().keys).toBeGreaterThan(0);
  });

  it("hides the history panel but keeps the keys panel", () => {
    setLayout({ preset: "balanced", overrides: { history: false } });
    render(<Play />);
    expect(panels().keys).toBeGreaterThan(0);
    expect(panels().history).toBe(0);
  });

  it("hides the keys panel but keeps the history panel", () => {
    setLayout({ preset: "balanced", overrides: { keys: false } });
    render(<Play />);
    expect(panels().history).toBeGreaterThan(0);
    expect(panels().keys).toBe(0);
  });
});
