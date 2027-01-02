// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { wcaLettersToStudio } from "@/lib/scrambleOrientation";
import { LiveSolutionPreview } from "./LiveSolutionPreview";

vi.mock("./LazyPuzzle3DCanvas", () => ({
  LazyPuzzle3DCanvas: ({ scramble }: { scramble: string }) => <div data-testid="preview">{scramble}</div>,
}));

const CENTER_D = 3 * 9 + 4;
const SCRAMBLE = "R U F'";

function choose(crossColor: string) {
  localStorage.setItem("cfop-app-solver-settings-v1", JSON.stringify({ crossColor }));
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("LiveSolutionPreview", () => {
  it.each(["U", "R", "F", "D", "L", "B"])("ô lời giải còn trống đã cầm màu cross %s ở mặt D", color => {
    choose(color);
    render(<LiveSolutionPreview eventId="333" scramble={SCRAMBLE} solution="" language="vi" />);
    const shown = screen.getByTestId("preview").textContent!;
    // Bỏ đúng phần scramble, còn lại là phép xoay đưa màu cross xuống đáy.
    expect(shown.startsWith(SCRAMBLE)).toBe(true);
    const rotation = shown.slice(SCRAMBLE.length).trim();
    expect(wcaLettersToStudio(applyFastMoves(SOLVED_FAST_STATE, rotation))[CENTER_D]).toBe(color);
  });

  it("lượt ghi theo thế cầm WCA (smart cube) giữ nguyên scramble", () => {
    choose("D");
    render(<LiveSolutionPreview eventId="333" scramble={SCRAMBLE} solution="" language="vi" wcaFrame />);
    expect(screen.getByTestId("preview").textContent).toBe(SCRAMBLE);
  });
});
