import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { activeFollowStep, phaseFollowSteps } from "../lib/followSteps";
import { SolverFollowGuide } from "./SolverFollowGuide";

beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
});
afterEach(cleanup);

const names = ["Cross", "F2L 1", "F2L 2", "F2L 3", "F2L 4", "OLL", "PLL"];
const phases = names.map(name => ({ name, moves: ["R", "U"] }));

function guide(steps = phaseFollowSteps(phases, name => name), onSeek = vi.fn(), cursor = 0) {
  return <SolverFollowGuide
    steps={steps}
    activeIndex={activeFollowStep(steps, cursor)}
    cursor={cursor}
    total={steps.at(-1)?.end ?? 0}
    onSeek={onSeek}
    onStep={vi.fn()}
    onRestart={vi.fn()}
  />;
}

describe("direct Follow phase selector", () => {
  it("offers seven phases and reaches PLL in two actions, at its first move", async () => {
    const user = userEvent.setup();
    const steps = phaseFollowSteps(phases, name => name);
    const onSeek = vi.fn();
    const { rerender } = render(guide(steps, onSeek));
    const picker = screen.getByRole("combobox", { name: "Chọn bước lời giải" });
    expect(picker).toHaveTextContent("Cross");
    await user.click(picker);
    expect(screen.getAllByRole("option").map(option => option.textContent)).toEqual(names);
    await user.click(screen.getByRole("option", { name: "PLL" }));
    expect(onSeek).toHaveBeenCalledWith(13);
    rerender(guide(steps, onSeek, 13));
    expect(picker).toHaveTextContent("PLL");
    expect(screen.getByRole("button", { name: "R" })).toHaveAttribute("aria-current", "step");
  });

  it("skips phases with no moves and retains correct boundaries via keyboard", async () => {
    const user = userEvent.setup();
    const steps = phaseFollowSteps(phases.map((phase, index) => index === 1 ? { ...phase, moves: [] } : phase), name => name);
    const onSeek = vi.fn();
    render(guide(steps, onSeek, 2));
    const picker = screen.getByRole("combobox", { name: "Chọn bước lời giải" });
    picker.focus();
    await user.keyboard("{ArrowDown}");
    expect(screen.queryByRole("option", { name: "F2L 1" })).not.toBeInTheDocument();
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onSeek).toHaveBeenCalledWith(3);
  });
});
