import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SolverInputPanel } from "./SolverInputPanel";
import { SolverSolutionPanel } from "./SolverSolutionPanel";
import { SolverToolbar } from "./SolverToolbar";

afterEach(() => cleanup());

describe("the solver toolbar", () => {
  it("marks the chosen solver and input", () => {
    render(
      <SolverToolbar
        solverKind="cfop"
        onSolverKindChange={() => undefined}
        mode="scramble"
        onModeChange={() => undefined}
        loading={false}
        status=""
      />
    );

    expect(screen.getByRole("button", { name: "3×3 CFOP" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByRole("button", { name: "3×3 BLD" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
    expect(screen.getByRole("status")).toHaveTextContent("Sẵn sàng");
  });

  it("tells the visitor that the engine is working", () => {
    render(
      <SolverToolbar
        solverKind="cfop"
        onSolverKindChange={() => undefined}
        mode="scramble"
        onModeChange={() => undefined}
        loading
        status="Đang tìm cross…"
      />
    );

    expect(screen.getByRole("status")).toHaveTextContent("Đang tìm cross…");
  });
});

describe("the solver input panel", () => {
  it("asks for a scramble with a visible label", () => {
    render(
      <SolverInputPanel
        solverKind="cfop"
        mode="scramble"
        value="R U"
        loading={false}
        status=""
        error=""
        stateValidation={null}
        recentStates={[]}
        onValueChange={() => undefined}
        onStateEdit={() => undefined}
        onRandomScramble={() => undefined}
        onSolve={() => undefined}
        onCancel={() => undefined}
        onSelectRecentState={() => undefined}
        onRemoveRecentState={() => undefined}
        onCameraState={() => undefined}
      />
    );

    expect(screen.getByLabelText("Các nước scramble")).toHaveValue("R U");
    expect(
      screen.getByRole("button", { name: /Scramble ngẫu nhiên/ })
    ).toBeInTheDocument();
  });

  it("refuses to solve a state that has not been validated", () => {
    const onSolve = vi.fn();
    render(
      <SolverInputPanel
        solverKind="cfop"
        mode="state"
        value="UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB"
        loading={false}
        status=""
        error=""
        stateValidation={null}
        recentStates={[]}
        onValueChange={() => undefined}
        onStateEdit={() => undefined}
        onRandomScramble={() => undefined}
        onSolve={onSolve}
        onCancel={() => undefined}
        onSelectRecentState={() => undefined}
        onRemoveRecentState={() => undefined}
        onCameraState={() => undefined}
      />
    );

    expect(
      screen.getByRole("button", { name: /Tìm cách giải/ })
    ).toBeDisabled();
  });
});

describe("the solver solution panel", () => {
  const base = {
    view: "3d" as const,
    onViewChange: () => undefined,
    title: "Cross",
    subtitle: "Nước: D",
    move: "D",
    moveLabel: "Nước",
    turnCount: 12,
    cursor: 0,
    playing: false,
    playbackSpeed: 1,
    onTogglePlay: () => undefined,
    onStep: () => undefined,
    onReset: () => undefined,
    onSeek: () => undefined,
    onPlaybackSpeedChange: () => undefined,
    children: <div>the cube</div>,
  };

  it("hides the playback until there is something to play", () => {
    render(<SolverSolutionPanel {...base} hasResult={false} />);

    expect(
      screen.queryByRole("button", { name: "Phát" })
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Bấm “Tìm cách giải”/)).toBeInTheDocument();
  });

  it("keeps the Follow summary in normal flow when there is no view switch", () => {
    const { container, rerender } = render(<SolverSolutionPanel {...base} hasResult hideViewSwitch eyebrow="Bước 02 / 12" />);
    const summary = container.querySelector("[data-solver-stage-summary]");
    expect(summary).toHaveTextContent("Bước 02 / 12");
    expect(summary).not.toHaveClass("absolute");
    expect(summary).not.toHaveClass("max-w-[calc(100%-13rem)]");
    rerender(<SolverSolutionPanel {...base} hasResult />);
    expect(container.querySelector("[data-solver-stage-summary]")).toHaveClass("absolute");
  });

  it("walks the solution once there is one", () => {
    const onStep = vi.fn();
    render(<SolverSolutionPanel {...base} hasResult onStep={onStep} />);

    fireEvent.click(screen.getByRole("button", { name: "Sau" }));
    expect(onStep).toHaveBeenCalledWith(1);
  });
});
