import { pickView } from "@/test/pickView";
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./Home";
import type { BldResult, F2LSlot, SolverResult } from "@/lib/solverRuntime";
import { applyFastMoves, invertAlgorithm } from "@/lib/fastCube";
import { sameOpeningFixture } from "@/features/solver/lib/sameOpeningCandidate.fixture";
import { isVerifiedOpeningCandidate, verifiedF2lPhaseOrder, sameOpeningSlotOrder, sameSolutionSequence, secondTargetSlotOrder, isVerifiedSecondTargetCandidate } from "@/features/solver/lib/solutionComparison";
import { heldNotationResult, orientForCross, scrambledState, solutionSetupRotation } from "@/lib/scrambleOrientation";
import { readStateDraft, writeStateDraft } from "@/features/solver/lib/stateDraft";
import { toast } from "sonner";

const mocks = vi.hoisted(() => ({
  solve: vi.fn(),
  validate: vi.fn(),
  bld: vi.fn(),
  short: vi.fn(),
  copy: vi.fn(),
  download: vi.fn(),
}));

vi.mock("@/lib/copyText", () => ({ copyText: mocks.copy }));
vi.mock("@/lib/browserDownload", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/browserDownload")>(),
  downloadFile: mocks.download,
}));

vi.mock("@/features/puzzle-solver", async importOriginal => {
  const original = await importOriginal<typeof import("@/features/puzzle-solver")>();
  // Khung 3D cần IntersectionObserver và animate của trình duyệt thật; test chỉ cần biết nó có mặt.
  return {
    ...original,
    solveOtherPuzzle: mocks.short,
    SolutionStage: () => <div data-testid="solution-stage" />,
  };
});

vi.mock("@/lib/solverRuntime", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/solverRuntime")>();
  return {
    ...original,
    warmSolverInBrowser: () => Promise.resolve(),
    solveInBrowser: mocks.solve,
    validateStateInBrowser: mocks.validate,
    analyzeBldInBrowser: mocks.bld,
  };
});

const SOLVED = "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";

function solverResult() {
  return {
    initial_state: SOLVED,
    final_state: SOLVED,
    algorithm: "R U R' U'",
    phases: [
      {
        name: "cross",
        algorithm: "D",
        moves: ["D"],
        state_after: SOLVED,
        valid_after: true,
        predicate_after: true,
        case_id: null,
        start: 0,
        end: 1,
      },
    ],
    trace: [{ index: 0, phase: "cross", move: "D", state: SOLVED }],
    opening: { requested: "cross", target: "cross", achieved: "cross", attempts: ["cross"], fallback_count: 0, did_fallback: false },
    last_layer: { requested: "auto", achieved: "oll_pll", attempts: ["oll_pll"], fallback_count: 0, did_fallback: false },
  };
}

function comparisonFixture(moves: string[], requested = "cross", achieved = requested): SolverResult {
  const initial = scrambledState("R");
  let state = initial;
  const trace = moves.map((move, index) => ({
    index: index + 1,
    phase: achieved === "cross" ? "cross" : "xcross_FR",
    move,
    state: (state = applyFastMoves(state, move)),
  }));
  expect(state).toBe(SOLVED);
  return {
    initial_state: initial,
    final_state: state,
    algorithm: moves.join(" "),
    phases: [{
      name: trace[0]!.phase, algorithm: moves.join(" "), moves,
      state_after: state, valid_after: true, predicate_after: true,
      case_id: null, start: 0, end: moves.length,
    }],
    trace,
    opening: { requested, target: requested, achieved, attempts: [requested], fallback_count: requested === achieved ? 0 : 1, did_fallback: requested !== achieved },
    last_layer: { requested: "auto", achieved: "oll_pll", attempts: ["oll_pll"], fallback_count: 0, did_fallback: false },
  };
}

function bldResult(): BldResult {
  return {
    initial_state:
      "UULUUFUUFRRUBRRURRFFDFFUFFFDDRDDDDDDBLLLLLLLLBRRBBBBBB",
    analysis: {
      method: "3style-speffz",
      buffers: {
        edge: { letter: "C", position: "UF" },
        corner: { letter: "A", position: "UBL" },
      },
      edges: {
        cycles: [
          {
            buffer: "C",
            targets: ["D", "L"],
            cycle_break: true,
            memo: "DL",
            execution_keys: ["CDL"],
          },
        ],
        memo: ["•D", "L•"],
        execution_keys: ["CDL"],
      },
      corners: {
        cycles: [
          {
            buffer: "A",
            targets: ["B", "E", "Q", "R", "N"],
            cycle_break: false,
            memo: "BEQRN",
            execution_keys: ["ABE", "AQR"],
          },
        ],
        memo: ["BE", "QR", "N•"],
        execution_keys: ["ABE", "AQR"],
      },
      special: {
        parity: false,
        edge_flips: [],
        corner_twists: [{ position: "UFR", direction: "ccw" }],
        edge_orientation_sum: 0,
        corner_orientation_sum: 2,
      },
      solved: false,
      catalog: {
        provider: "BLDDB",
        source: "https://github.com/nbwzx/blddb",
        note: "Execution algorithms are resolved by exact Speffz key.",
      },
    },
  };
}

beforeEach(() => {
  mocks.solve.mockReset().mockResolvedValue(solverResult());
  mocks.validate.mockReset().mockResolvedValue({ valid: true, message: "Trạng thái hợp lệ." });
  mocks.bld.mockReset();
  mocks.copy.mockReset().mockResolvedValue(true);
  mocks.download.mockReset();
  mocks.short.mockReset().mockResolvedValue({
    scramble: "R U R'",
    solution: "R U' R'",
    moves: 3,
  });
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => cleanup());

/** Bấm thẻ phương pháp là sang bước nhập. */
const goToInput = (method = /^CFOP/) => fireEvent.click(screen.getByRole("button", { name: method }));

describe("the Rubik solver workspace", () => {
  it("opens on the method step with one heading, a three-step path and every registered method", () => {
    render(<Home />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const steps = within(screen.getByRole("navigation", { name: "Các bước giải" }));
    expect(steps.getByRole("button", { name: /Chọn phương pháp/ })).toHaveAttribute("aria-current", "step");
    expect(steps.getByRole("button", { name: /Nhập khối/ })).toBeDisabled();
    expect(steps.getByRole("button", { name: /Làm theo/ })).toBeDisabled();

    const choices = within(screen.getByRole("group", { name: "Phương pháp giải" }));
    expect(choices.getByRole("button", { name: /^CFOP/ })).toHaveAttribute("aria-pressed", "true");
    expect(choices.getByRole("button", { name: /^Roux/ })).toHaveAttribute("aria-pressed", "false");
    expect(choices.getByRole("button", { name: /^FM/ })).toHaveAttribute("aria-pressed", "false");
    expect(choices.getByRole("button", { name: /^3×3 BLD/ })).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("asks for the cube itself by default (painting colours), not a scramble", () => {
    render(<Home />);
    goToInput();

    expect(screen.getByText("Tô màu", { selector: "p span span, p span" })).toBeInTheDocument();
    expect(screen.getByLabelText("Chuỗi 54 sticker")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Giải khối của tôi/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Phát" })).not.toBeInTheDocument();
  });

  it("starts the scramble tab empty instead of pre-filling a random scramble", () => {
    render(<Home />);
    goToInput();

    pickView("Ký hiệu scramble");

    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  it("solves the cube and moves on to the follow-along step", async () => {
    render(<Home />);
    goToInput();

    await waitFor(() => expect(screen.getByRole("button", { name: /Giải khối của tôi/ })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));

    await waitFor(() => expect(mocks.solve).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole("button", { name: "Phát" })).toBeInTheDocument());
    expect(screen.getByRole("navigation", { name: "Các bước giải" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tiếp" })).toBeEnabled();
    expect(screen.getByTestId("follow-moves")).toHaveTextContent("D");
    expect(screen.getAllByText(/1 nước/).length).toBeGreaterThan(0);
    // Cách cầm khối nằm ngay trên các nước, không bị gập vào phần cả lời giải.
    const notice = within(screen.getByRole("region", { name: "Làm theo" })).getAllByText("Xoay trước")[0]!;
    expect(
      notice.compareDocumentPosition(screen.getByTestId("follow-moves")) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("offers a separate blank Solver report on a failed input without sharing the input", async () => {
    render(<Home />);
    goToInput();
    pickView("Ký hiệu scramble");
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "Q-private-test" } });
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    const link = await screen.findByRole("link", { name: "Báo lỗi này (mở tab mới)" });
    expect(link).toHaveAttribute("href", "/report-bug?category=solver");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(input).toHaveValue("Q-private-test");
    expect(mocks.solve).not.toHaveBeenCalled();
  });

  it("also offers a report on an automatically opened shared solve that fails", async () => {
    window.history.replaceState(null, "", "/learn/solve?k=cfop&s=Q-private-test");
    render(<Home />);
    const link = await screen.findByRole("link", { name: "Báo lỗi này (mở tab mới)" });
    expect(link).toHaveAttribute("href", "/report-bug?category=solver");
    expect(link).not.toHaveAttribute("href", expect.stringContaining("private-test"));
    expect(within(screen.getByRole("navigation", { name: "Các bước giải" })).getByRole("button", { name: "Nhập khối" })).toBeEnabled();
  });

  it("automatically solves the pre-scrambled guest example and lets the visitor enter their own scramble", async () => {
    const draft = scrambledState("U R");
    writeStateDraft(draft);
    const sample = "R U R' U' L2 D F2 U R2 B' L F'";
    window.history.replaceState(null, "", "/learn/solve?" + new URLSearchParams({ k: "cfop", s: sample }));
    render(<Home />);
    await screen.findByTestId("follow-moves");
    expect(mocks.solve).toHaveBeenCalledTimes(1);
    expect(mocks.solve.mock.calls[0]?.slice(0, 2)).toEqual(["state", scrambledState(sample)]);
    expect(readStateDraft()).toBe(draft);

    const steps = within(screen.getByRole("navigation", { name: "Các bước giải" }));
    fireEvent.click(steps.getByRole("button", { name: "Nhập khối" }));
    const input = screen.getByRole("textbox");
    expect(input).toHaveValue(sample);
    const ownScramble = "R U R' U'";
    fireEvent.change(input, { target: { value: ownScramble } });
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    await screen.findByTestId("follow-moves");
    expect(mocks.solve).toHaveBeenCalledTimes(2);
    expect(mocks.solve.mock.calls[1]?.slice(0, 2)).toEqual(["state", scrambledState(ownScramble)]);
    expect(readStateDraft()).toBe(draft);
    expect(localStorage.getItem("cfop-experience-v1")).toBeNull();
    expect(localStorage.getItem("cfop-solve-history-v1")).toBeNull();
  });

  it("shows all seven CFOP stages in the full report including a zero-move phase", async () => {
    const result = solverResult();
    let cursor = 0;
    const names = ["cross", "f2l_FR", "f2l_FL", "f2l_BL", "f2l_BR", "oll", "pll"];
    result.phases = names.map((name, index) => {
      const moves = index === 5 ? [] : ["D"];
      const start = cursor;
      cursor += moves.length;
      return { ...result.phases[0]!, name, moves, algorithm: moves.join(" "), start, end: cursor };
    });
    result.trace = result.phases.flatMap(phase => phase.moves.map((move, index) => ({
      index: phase.start + index, phase: phase.name, move, state: SOLVED,
    })));
    mocks.solve.mockResolvedValue(result);
    render(<Home />);
    goToInput();
    await waitFor(() => expect(screen.getByRole("button", { name: /Giải khối của tôi/ })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    const summary = await screen.findByText("Xem cả lời giải");
    fireEvent.click(summary);
    const report = within(summary.closest("details")!);
    expect(report.getByRole("button", { name: "6 OLL" })).toBeInTheDocument();
    expect(report.getByRole("button", { name: "7 PLL" })).toBeInTheDocument();
    expect(report.getByText("0 nước")).toBeInTheDocument();
  });

  it("sends an unpainted cube back to painting instead of showing an empty stage", async () => {
    mocks.solve.mockResolvedValue({ ...solverResult(), algorithm: "", phases: [], trace: [] });
    render(<Home />);
    goToInput();
    await waitFor(() => expect(screen.getByRole("button", { name: /Giải khối của tôi/ })).toBeEnabled(), { timeout: 5_000 });
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));

    fireEvent.click(await screen.findByRole("button", { name: "Tô màu khối của tôi" }));
    expect(screen.getByRole("button", { name: /Giải khối của tôi/ })).toBeInTheDocument();
  });

  it("steps through the moves one at a time and marks the move to do now", async () => {
    render(<Home />);
    goToInput();
    await waitFor(() => expect(screen.getByRole("button", { name: /Giải khối của tôi/ })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Tiếp" })).toBeInTheDocument());

    const moves = within(screen.getByTestId("follow-moves"));
    expect(moves.getByRole("button", { name: "D" })).not.toHaveAttribute("aria-current");
    fireEvent.click(screen.getByRole("button", { name: "Tiếp" }));

    await waitFor(() => expect(moves.getByRole("button", { name: "D" })).toHaveAttribute("aria-current", "step"));
    expect(screen.getByText("Khối đã giải xong")).toBeInTheDocument();
  });

  async function solveForComparison() {
    mocks.solve.mockResolvedValueOnce(comparisonFixture(["L'"]));
    render(<Home />);
    goToInput();
    pickView("Ký hiệu scramble");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "R" } });
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    const panel = await screen.findByRole("region", { name: "So sánh lời giải CFOP" });
    expect(mocks.solve).toHaveBeenCalledTimes(1);
    return within(panel);
  }

  function prepareRecentCrossU() {
    const original = sameOpeningFixture("U");
    original.last_layer.requested = "auto";
    const scramble = "R U R' L' U' L";
    expect(original.initial_state).toBe(scrambledState(scramble));
    expect(isVerifiedOpeningCandidate(original, original.initial_state, "U", "cross", { lastLayer: "auto" })).toBe(true);
    expect(isVerifiedOpeningCandidate(original, original.initial_state, "D", "cross", { lastLayer: "auto" })).toBe(false);
    localStorage.setItem("cfop-studio-recent-states-v1", JSON.stringify([{
      id: "saved-u", state: original.initial_state, label: "Fixture U cross", savedAt: "2026-12-28T00:00:00.000Z", crossColor: "U",
    }]));
    render(<Home />);
    goToInput();
    fireEvent.click(screen.getByRole("button", { name: "Fixture U cross" }));
    pickView("Ký hiệu scramble");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: scramble } });
    return { original, scramble };
  }

  it("does not reuse a verified U-Cross solution after resetting the selected hold to D", async () => {
    const { original, scramble } = prepareRecentCrossU();
    mocks.solve.mockResolvedValueOnce(original);
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    await screen.findByRole("region", { name: "So sánh lời giải CFOP" });
    expect(mocks.solve.mock.calls[0]?.[2]).toBe("U");
    const steps = within(screen.getByRole("navigation", { name: "Các bước giải" }));
    fireEvent.click(steps.getByRole("button", { name: "Nhập khối" }));
    expect(steps.getByRole("button", { name: "Làm theo" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Đặt lại tùy chọn" }));
    expect(steps.getByRole("button", { name: "Làm theo" })).toBeDisabled();
    expect(screen.getByRole("textbox")).toHaveValue(scramble);
    expect(mocks.solve).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("follow-moves")).not.toBeInTheDocument();
    const moves = original.trace.map(step => step.move);
    const next: SolverResult = { ...original, phases: [{ ...original.phases[0]!, moves, algorithm: moves.join(" "), state_after: original.final_state, end: moves.length }], trace: original.trace.map(step => ({ ...step, phase: "cross" })) };
    expect(isVerifiedOpeningCandidate(next, next.initial_state, "D", "cross", { lastLayer: "auto" })).toBe(true);
    mocks.solve.mockResolvedValueOnce(next);
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    await screen.findByRole("region", { name: "So sánh lời giải CFOP" });
    expect(mocks.solve.mock.calls[1]?.[2]).toBe("D");
  });

  it("discards an in-flight U-Cross completion when Reset changes the Cross", async () => {
    const { original, scramble } = prepareRecentCrossU();
    let resolve!: (result: SolverResult) => void;
    mocks.solve.mockReturnValueOnce(new Promise<SolverResult>(done => { resolve = done; }));
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    await waitFor(() => expect(mocks.solve).toHaveBeenCalledTimes(1));
    expect(mocks.solve.mock.calls[0]?.[2]).toBe("U");
    fireEvent.click(screen.getByRole("button", { name: "Đặt lại tùy chọn" }));
    await act(async () => { resolve(original); });
    const steps = within(screen.getByRole("navigation", { name: "Các bước giải" }));
    expect(steps.getByRole("button", { name: "Nhập khối" })).toHaveAttribute("aria-current", "step");
    expect(steps.getByRole("button", { name: "Làm theo" })).toBeDisabled();
    expect(screen.getByRole("textbox")).toHaveValue(scramble);
    expect(screen.queryByTestId("follow-moves")).not.toBeInTheDocument();
    expect(mocks.solve).toHaveBeenCalledTimes(1);
  });

  it("retains the explicitly selected candidate and cursor on a same-Cross options reset", async () => {
    const compare = await solveForComparison();
    mocks.solve.mockResolvedValueOnce(comparisonFixture(["U", "U'", "L'"], "xcross"));
    fireEvent.click(compare.getByRole("button", { name: "Tìm thêm: XCROSS" }));
    fireEvent.click(await compare.findByRole("button", { name: "Làm theo: Phương án khác" }));
    fireEvent.click(within(screen.getByRole("region", { name: "Làm theo" })).getByRole("button", { name: "Tiếp" }));
    const cursor = screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')?.textContent;
    expect(cursor).toBeTruthy();
    const steps = within(screen.getByRole("navigation", { name: "Các bước giải" }));
    fireEvent.click(steps.getByRole("button", { name: "Nhập khối" }));
    fireEvent.click(screen.getByRole("button", { name: "Đặt lại tùy chọn" }));
    expect(steps.getByRole("button", { name: "Làm theo" })).toBeEnabled();
    fireEvent.click(steps.getByRole("button", { name: "Làm theo" }));
    const restored = within(await screen.findByRole("region", { name: "So sánh lời giải CFOP" }));
    expect(restored.getByRole("button", { name: "Làm theo: Phương án khác" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).toHaveTextContent(cursor!);
    expect(mocks.solve).toHaveBeenCalledTimes(2);
  });

  it("builds comparison from the physical scramble when a shared move uses three reverse quarters", async () => {
    // R3' is R, not R'. The worker and both comparison tools must use the
    // same state the shared scramble describes, not the opposite turn.
    const share = new URLSearchParams({ k: "cfop", s: "R3'" });
    window.history.replaceState(null, "", "/learn/solve?" + share);
    mocks.solve.mockResolvedValueOnce(comparisonFixture(["L'"]));
    render(<Home />);
    await screen.findByRole("region", { name: "So sánh lời giải CFOP" });
    expect(mocks.solve.mock.calls[0]?.slice(0, 2)).toEqual(["state", scrambledState("R")]);
    expect(mocks.solve.mock.calls[0]?.[1]).not.toBe(scrambledState("R'"));
    expect(screen.getByTestId("follow-moves")).toHaveTextContent("L'");
    const url = document.querySelector("[data-share-url]")?.getAttribute("data-share-url");
    expect(new URL(url!).searchParams.get("s")).toBe("R3'");
  });

  it.each(["Hoàn tác", "Làm lại"])("invalidates the painted state's previous solution on %s, without changing the draft history", async (action) => {
    const scrambled = comparisonFixture(["L'"]);
    const solved: SolverResult = {
      ...scrambled, initial_state: SOLVED, algorithm: "", trace: [],
      phases: [{ ...scrambled.phases[0]!, algorithm: "", moves: [], start: 0, end: 0 }],
    };
    expect(isVerifiedOpeningCandidate(scrambled, scrambled.initial_state, "D", "cross", { lastLayer: "auto" })).toBe(true);
    expect(isVerifiedOpeningCandidate(solved, SOLVED, "D", "cross", { lastLayer: "auto" })).toBe(true);
    writeStateDraft(scrambled.initial_state);
    render(<Home />);
    goToInput();
    fireEvent.click(await screen.findByRole("button", { name: "Về khối đã giải" }));
    await waitFor(() => expect(readStateDraft()).toBe(SOLVED));
    // Undo is available from the solved draft; redo is available after undo.
    if (action === "Làm lại") {
      fireEvent.click(screen.getByRole("button", { name: "Hoàn tác" }));
      await waitFor(() => expect(readStateDraft()).toBe(scrambled.initial_state));
    }
    const before = action === "Hoàn tác" ? solved : scrambled;
    const after = action === "Hoàn tác" ? scrambled : solved;
    mocks.solve.mockResolvedValueOnce(before);
    await waitFor(() => expect(screen.getByRole("button", { name: /Giải khối của tôi/ })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    if (before.trace.length) await screen.findByRole("region", { name: "So sánh lời giải CFOP" });
    else await screen.findByRole("heading", { name: /Khối này đã được giải sẵn/ });
    expect(mocks.solve.mock.calls[0]?.slice(0, 2)).toEqual(["state", before.initial_state]);
    const steps = within(screen.getByRole("navigation", { name: "Các bước giải" }));
    fireEvent.click(steps.getByRole("button", { name: "Nhập khối" }));
    expect(steps.getByRole("button", { name: "Làm theo" })).toBeEnabled();
    fireEvent.click(await screen.findByRole("button", { name: action }));
    await waitFor(() => expect(readStateDraft()).toBe(after.initial_state));
    expect(steps.getByRole("button", { name: "Làm theo" })).toBeDisabled();
    expect(screen.queryByTestId("follow-moves")).toBeNull();
    expect(mocks.solve).toHaveBeenCalledTimes(1);
    // Draft history is still reversible and solving uses the new exact state.
    expect(screen.getByRole("button", { name: action === "Hoàn tác" ? "Làm lại" : "Hoàn tác" })).toBeEnabled();
    mocks.solve.mockResolvedValueOnce(after);
    await waitFor(() => expect(screen.getByRole("button", { name: /Giải khối của tôi/ })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    if (after.trace.length) await screen.findByRole("region", { name: "So sánh lời giải CFOP" });
    else await screen.findByRole("heading", { name: /Khối này đã được giải sẵn/ });
    expect(mocks.solve.mock.calls[1]?.slice(0, 2)).toEqual(["state", after.initial_state]);
    expect(mocks.solve).toHaveBeenCalledTimes(2);
  }, 30_000);

  it.each(["Hoàn tác", "Làm lại"])("does not expose a replay after %s restores a physically invalid painted state", async (action) => {
    const scrambled = comparisonFixture(["L'"]);
    const solved: SolverResult = {
      ...scrambled, initial_state: SOLVED, algorithm: "", trace: [],
      phases: [{ ...scrambled.phases[0]!, algorithm: "", moves: [], start: 0, end: 0 }],
    };
    mocks.validate.mockImplementation(async (state: string) => ({ valid: state === SOLVED, message: state === SOLVED ? "OK" : "Invalid test state" }));
    render(<Home />);
    goToInput();
    fireEvent.click(await screen.findByRole("button", { name: "Màu mặt R, cam" }));
    fireEvent.click(screen.getByRole("button", { name: /Mặt U, hàng 1 cột 1,/ }));
    await waitFor(() => expect(readStateDraft()).not.toBe(SOLVED));
    const invalid = readStateDraft()!;
    expect(invalid).toHaveLength(54);
    expect(invalid.split("").filter(color => color === "R")).not.toHaveLength(9);
    fireEvent.click(screen.getByRole("button", { name: action === "Hoàn tác" ? "Về khối đã giải" : "Hoàn tác" }));
    await waitFor(() => expect(readStateDraft()).toBe(SOLVED));
    mocks.solve.mockResolvedValueOnce(solved);
    await waitFor(() => expect(screen.getByRole("button", { name: /Giải khối của tôi/ })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    await screen.findByRole("heading", { name: /Khối này đã được giải sẵn/ });
    const steps = within(screen.getByRole("navigation", { name: "Các bước giải" }));
    fireEvent.click(steps.getByRole("button", { name: "Nhập khối" }));
    // Resetting an already solved state is a no-op, so the valid result stays.
    fireEvent.click(await screen.findByRole("button", { name: "Về khối đã giải" }));
    await waitFor(() => expect(readStateDraft()).toBe(SOLVED));
    expect(steps.getByRole("button", { name: "Làm theo" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: action }));
    await waitFor(() => expect(readStateDraft()).toBe(invalid));
    expect(steps.getByRole("button", { name: "Làm theo" })).toBeDisabled();
    await waitFor(() => expect(screen.getByRole("button", { name: /Giải khối của tôi/ })).toBeDisabled());
    expect(mocks.solve).toHaveBeenCalledTimes(1);
  }, 30_000);

  it("copies the selected measured execution identically from both report actions in its held frame", async () => {
    const color = "F" as const;
    localStorage.setItem("cfop-app-solver-settings-v1", JSON.stringify({ crossColor: color, opening: "cross", lastLayer: "auto" }));
    const original = comparisonFixture(["L'"]);
    const alternate = comparisonFixture(["U", "U'", "L'"], "xcross");
    // The solver keeps a simplified algorithm in addition to the raw execution
    // trace. Cancelling U U' must not change the copied measured candidate.
    alternate.phases[0]!.algorithm = alternate.algorithm = "L'";
    expect(isVerifiedOpeningCandidate(original, original.initial_state, color, "cross", { lastLayer: "auto" })).toBe(true);
    expect(isVerifiedOpeningCandidate(alternate, original.initial_state, color, "xcross", { lastLayer: "auto" })).toBe(true);
    const compare = await solveForComparison();
    expect(mocks.solve.mock.calls[0]?.[2]).toBe(color);
    const share = document.querySelector("[data-share-url]")?.getAttribute("data-share-url");
    expect(new URL(share!).searchParams.get("s")).toBe("R");
    const storedBefore = JSON.stringify(localStorage), draftBefore = JSON.stringify(sessionStorage);
    mocks.solve.mockResolvedValueOnce(alternate);
    fireEvent.click(compare.getByRole("button", { name: "Tìm thêm: XCROSS" }));
    const follow = await compare.findByRole("button", { name: "Làm theo: Phương án khác" });
    expect(follow).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(follow);
    const shown = heldNotationResult(alternate, color);
    const heldRaw = shown.trace.map(step => step.move).join(" ");
    const setup = solutionSetupRotation(color);
    expect(setup).not.toBe("");
    expect(applyFastMoves(orientForCross(original.initial_state, color), heldRaw)).toBe(orientForCross(alternate.final_state, color));
    expect(within(screen.getByTestId("follow-moves")).getAllByRole("button").map(button => button.textContent?.trim())).toEqual(shown.trace.map(step => step.move));
    const mainCopy = within(document.querySelector("[data-share-url]")!.parentElement!).getByRole("button", { name: "Sao chép lời giải" });
    fireEvent.click(mainCopy);
    const expected = mocks.copy.mock.lastCall?.[0];
    expect(expected).toContain(`Xoay trước: ${setup}`);
    expect(expected).toContain(`Toàn bộ (3): ${heldRaw}`);
    const summary = screen.getByText("Xem cả lời giải");
    fireEvent.click(summary);
    const report = within(summary.closest("details")!);
    expect(report.getByText(/3 nước · 1 bước/)).toBeInTheDocument();
    fireEvent.click(report.getByRole("button", { name: "Sao chép lời giải" }));
    expect.soft(mocks.copy).toHaveBeenLastCalledWith(expected);
    fireEvent.click(report.getByRole("button", { name: "Sao chép các nước" }));
    expect.soft(mocks.copy).toHaveBeenLastCalledWith(heldRaw);
    fireEvent.click(report.getByRole("button", { name: "Tải các bước giải" }));
    expect(mocks.download).toHaveBeenLastCalledWith("cfop-solution-report.json", "application/json", expect.any(String));
    const exported = JSON.parse(mocks.download.mock.lastCall![2]);
    expect(exported.format).toBe("cfop-solver-studio/report@1");
    expect(exported.opening.requested).toBe("xcross");
    expect(exported.totalMoves).toBe(3);
    expect(exported.algorithm).toBe(shown.algorithm);
    expect(exported.phases[0].algorithm).toBe(shown.phases[0]!.algorithm);
    expect(exported.phases[0].moves).toEqual(shown.phases[0]!.moves);
    expect(exported.coordinateFrame).toEqual({ notation: "held-cross-down", stickerStates: "held-cross-down", crossColor: color, setupRotation: setup });
    let state = orientForCross(original.initial_state, color);
    for (const step of exported.trace) {
      state = applyFastMoves(state, step.move);
      expect(step.state).toBe(state);
    }
    expect(state).toBe(orientForCross(alternate.final_state, color));
    expect(document.querySelector("[data-share-url]")).toHaveAttribute("data-share-url", share);
    fireEvent.click(compare.getByRole("button", { name: "Làm theo: Phương án gốc" }));
    fireEvent.click(report.getByRole("button", { name: "Sao chép lời giải" }));
    expect(mocks.copy).toHaveBeenLastCalledWith(expect.stringContaining(`Toàn bộ (1): ${heldNotationResult(original,color).trace[0]!.move}`));
    expect(mocks.solve).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(localStorage)).toBe(storedBefore);
    expect(JSON.stringify(sessionStorage)).toBe(draftBefore);
  });

  it("compares on demand without losing the original cursor and switches candidates only explicitly", async () => {
    const compare = await solveForComparison();
    const alt = comparisonFixture(["U", "U'", "L'"], "xcross");
    mocks.solve.mockResolvedValueOnce(alt);
    const shareUrl = document.querySelector("[data-share-url]")?.getAttribute("data-share-url");
    expect(new URL(shareUrl!).searchParams.get("s")).toBe("R");
    const storedBefore = JSON.stringify(localStorage);
    const draftBefore = JSON.stringify(sessionStorage);
    const next = within(screen.getByRole("region", { name: "Làm theo" })).getByRole("button", { name: "Tiếp" });
    fireEvent.click(next);
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).toHaveTextContent("L'");
    fireEvent.click(compare.getByRole("button", { name: "Tìm thêm: XCROSS" }));
    const follow = await compare.findByRole("button", { name: "Làm theo: Phương án khác" });
    // Ranking is observational: measured moves only, not the active candidate.
    expect(within(compare.getByRole("heading", { name: "Phương án gốc" }).closest("article")!).getByText("Hạng 1/2")).toBeInTheDocument();
    expect(within(compare.getByRole("heading", { name: "Phương án khác" }).closest("article")!).getByText("Hạng 2/2")).toBeInTheDocument();
    expect(compare.getByText(/Xếp hạng.*nước xoay.*xoay cả khối/)).toBeInTheDocument();
    const initialRequest = mocks.solve.mock.calls[0]!;
    const secondRequest = mocks.solve.mock.calls[1]!;
    expect(secondRequest).toEqual(initialRequest.map((value, index) => index === 3 ? "xcross" : value));
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).toHaveTextContent("L'");
    fireEvent.click(follow);
    expect(screen.getByTestId("follow-moves")).toHaveTextContent("U");
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).toBeNull();
    expect(document.querySelector("[data-share-url]")).toHaveAttribute("data-share-url", shareUrl);
    fireEvent.click(within(document.querySelector("[data-share-url]")!.parentElement!).getByRole("button", { name: "Sao chép lời giải" }));
    expect(mocks.copy).toHaveBeenLastCalledWith(expect.stringContaining("Toàn bộ (3): U U' L'"));
    fireEvent.click(compare.getByRole("button", { name: "Làm theo: Phương án gốc" }));
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).toBeNull();
    expect(within(screen.getByTestId("follow-moves")).getAllByRole("button")).toHaveLength(1);
    fireEvent.click(within(document.querySelector("[data-share-url]")!.parentElement!).getByRole("button", { name: "Sao chép lời giải" }));
    expect(mocks.copy).toHaveBeenLastCalledWith(expect.stringContaining("Toàn bộ (1): L'"));
    expect(JSON.stringify(localStorage)).toBe(storedBefore);
    expect(JSON.stringify(sessionStorage)).toBe(draftBefore);
  });

  it("shows measured F2L tradeoffs against the original, without switching or another search", async () => {
    const sune = "R U R' U R U2 R'", fr = "R U R'", fl = "L' U' L";
    const scramble = `z2 ${sune} ${fr} ${fl} z2`;
    const initial_state = scrambledState(scramble);
    const make = (extended: boolean): SolverResult => {
      const opening = extended ? "xcross" : "cross";
      let state = initial_state;
      const trace: SolverResult["trace"] = [];
      const stages: [string, string][] = [
        [extended ? "xcross_FL" : "cross", extended ? invertAlgorithm(fl) : "U U'"],
        ...(!extended ? [["f2l_FL", invertAlgorithm(fl)] as [string, string]] : []),
        ["f2l_FR", invertAlgorithm(fr)],
        ["oll", extended ? `U U' U U' ${invertAlgorithm(sune)} x x'` : invertAlgorithm(sune)],
        ["pll", ""],
      ];
      const phases = stages.map(([name, algorithm]) => {
        const moves = algorithm.trim().split(/\s+/).filter(Boolean), start = trace.length;
        for (const move of moves) trace.push({ phase: name, move, index: trace.length + 1, state: state = applyFastMoves(state, move) });
        return { name, moves, algorithm, start, end: trace.length, state_after: state, predicate_after: true, valid_after: true, case_id: null };
      });
      const result: SolverResult = { initial_state, final_state: state, phases, trace, algorithm: trace.map(s => s.move).join(" "),
        opening: { requested: opening, target: opening, achieved: opening, attempts: [opening], did_fallback: false, fallback_count: 0 },
        last_layer: { requested: "auto", achieved: "oll_pll", attempts: ["oll_pll"], did_fallback: false, fallback_count: 0 } };
      expect(isVerifiedOpeningCandidate(result, initial_state, "D", opening, { lastLayer: "auto" })).toBe(true);
      return result;
    };
    const original = make(false), alternative = make(true);
    mocks.solve.mockResolvedValueOnce(original).mockResolvedValueOnce(alternative);
    render(<Home />);
    goToInput();
    pickView("Ký hiệu scramble");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: scramble } });
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    const panel = within(await screen.findByRole("region", { name: "So sánh lời giải CFOP" }));
    const originalCard = within(panel.getByRole("heading", { name: "Phương án gốc" }).closest("article")!);
    expect(originalCard.queryByText(/So với phương án gốc:/)).toBeNull();
    fireEvent.click(within(screen.getByRole("region", { name: "Làm theo" })).getByRole("button", { name: "Tiếp" }));
    const cursor = screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')?.textContent;
    const storage = JSON.stringify(localStorage), drafts = JSON.stringify(sessionStorage);
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm: XCROSS" }));
    const follow = await panel.findByRole("button", { name: "Làm theo: Phương án khác" });
    const card = within(panel.getByRole("heading", { name: "Phương án khác" }).closest("article")!);
    const delta = /So với phương án gốc: \+2 nước · \+2 lượt xoay cả khối · Đến hết F2L: −2 · sau F2L: \+4/;
    expect(card.getByText(delta)).toBeTruthy();
    expect(follow).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).toHaveTextContent(cursor!);
    fireEvent.click(follow);
    expect(card.getByText(delta)).toBeTruthy();
    expect(follow).toHaveAttribute("aria-pressed", "true");
    expect(mocks.solve).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(localStorage)).toBe(storage);
    expect(JSON.stringify(sessionStorage)).toBe(drafts);
  });

  it("requests a single same-opening slot order with original settings and only switches on explicit follow", async () => {
    const original = sameOpeningFixture("D"), alternate = sameOpeningFixture("D", true);
    original.last_layer.requested = alternate.last_layer.requested = "auto";
    mocks.solve.mockResolvedValueOnce(original);
    render(<Home />);
    goToInput();
    pickView("Ký hiệu scramble");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "z2 R U R' L' U' L z2" } });
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    const panel = within(await screen.findByRole("region", { name: "So sánh lời giải CFOP" }));
    expect(panel.queryByRole("button", { name: "Sao chép bảng so sánh" })).toBeNull();
    expect(mocks.solve.mock.calls[0]?.[1]).toBe(original.initial_state);
    const storedBefore = JSON.stringify(localStorage), draftBefore = JSON.stringify(sessionStorage);
    const follow = within(screen.getByRole("region", { name: "Làm theo" }));
    fireEvent.click(follow.getByRole("button", { name: "Tiếp" }));
    const cursorBefore = screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')?.textContent;
    mocks.solve.mockResolvedValueOnce(alternate);
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm: đổi thứ tự F2L" }));
    const select = await panel.findByRole("button", { name: "Làm theo: Cùng mở đầu, thứ tự F2L khác" });
    expect(mocks.solve.mock.calls[1]).toEqual([...mocks.solve.mock.calls[0]!, undefined, ["FL", "FR", "BR", "BL"]]);
    expect(mocks.solve).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')?.textContent).toBe(cursorBefore);
    expect(panel.queryByRole("button", { name: "Tìm thêm: đổi thứ tự F2L" })).toBeNull();
    expect(panel.getByRole("button", { name: "Tìm thêm: XCROSS" })).toBeTruthy();
    const copy = panel.getByRole("button", { name: "Sao chép bảng so sánh" });
    fireEvent.click(copy);
    await waitFor(() => expect(mocks.copy).toHaveBeenCalledWith(expect.stringContaining("So sánh lời giải đã kiểm chứng")));
    const copied = mocks.copy.mock.lastCall![0] as string;
    expect(copied).toContain(original.initial_state);
    expect(copied).toContain("Phương án gốc");
    expect(copied).toContain("Cùng mở đầu, thứ tự F2L khác");
    expect(copied.match(/Toàn bộ \(/g)).toHaveLength(2);
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')?.textContent).toBe(cursorBefore);
    expect(select).toHaveAttribute("aria-pressed", "false");
    expect(mocks.solve).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(localStorage)).toBe(storedBefore);
    expect(JSON.stringify(sessionStorage)).toBe(draftBefore);
    mocks.copy.mockResolvedValueOnce(false);
    const error = vi.spyOn(toast, "error");
    try {
      fireEvent.click(copy);
      await waitFor(() => expect(error).toHaveBeenCalledWith("Không sao chép được"));
      expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')?.textContent).toBe(cursorBefore);
      expect(select).toHaveAttribute("aria-pressed", "false");
    } finally { error.mockRestore(); }
    fireEvent.click(select);
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).toBeNull();

    // Third candidate completes BR at opening, has the same number of turns
    // as the currently selected same-opening candidate, but extra rotations.
    const third = sameOpeningFixture("D", true, false, "x x'");
    third.opening = { ...third.opening, requested: "xcross", target: "xcross", achieved: "xcross", attempts: ["xcross"] };
    third.last_layer.requested = "auto";
    third.phases[0]!.name = "xcross_BR";
    for (const step of third.trace.slice(0, third.phases[0]!.end)) step.phase = "xcross_BR";
    mocks.solve.mockResolvedValueOnce(third);
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm: XCROSS" }));
    const thirdFollow = await panel.findByRole("button", { name: "Làm theo: Phương án khác" });
    expect(mocks.solve).toHaveBeenCalledTimes(3);
    expect(within(panel.getByRole("heading", { name: "Phương án gốc" }).closest("article")!).getByText("Hạng 3/3")).toBeInTheDocument();
    expect(within(panel.getByRole("heading", { name: "Phương án khác" }).closest("article")!).getByText("Hạng 2/3")).toBeInTheDocument();
    expect(within(panel.getByRole("heading", { name: "Cùng mở đầu, thứ tự F2L khác" }).closest("article")!).getByText("Hạng 1/3")).toBeInTheDocument();
    // Same-opening and XCross costs compare through the same physical F2L
    // checkpoint rather than comparing different opening tiers.
    for (const [label, expected] of [["Phương án gốc", 12], ["Phương án khác", 6], ["Cùng mở đầu, thứ tự F2L khác", 6]] as const) {
      const card = within(panel.getByRole("heading", { name: label }).closest("article")!);
      expect(card.getByText("Nước đến hết F2L").nextElementSibling).toHaveTextContent(String(expected));
      expect(card.getByText("Nước sau F2L").nextElementSibling).toHaveTextContent("0");
    }
    expect(within(panel.getByRole("heading", { name: "Phương án khác" }).closest("article")!).getByText(/So với phương án gốc: −6 nước · \+2 lượt xoay cả khối · Đến hết F2L: −6 · sau F2L: 0/)).toBeTruthy();
    expect(within(panel.getByRole("heading", { name: "Cùng mở đầu, thứ tự F2L khác" }).closest("article")!).getByText(/So với phương án gốc: −6 nước · 0 lượt xoay cả khối · Đến hết F2L: −6 · sau F2L: 0/)).toBeTruthy();
    expect(panel.getAllByRole("article").map(card => within(card).getByRole("heading").textContent)).toEqual([
      "Phương án gốc", "Phương án khác", "Cùng mở đầu, thứ tự F2L khác",
    ]);
    fireEvent.click(panel.getByRole("button", { name: "Sao chép bảng so sánh" }));
    await waitFor(() => expect((mocks.copy.mock.lastCall![0] as string).match(/Toàn bộ \(/g)).toHaveLength(3));
    const detailSummary = panel.getByText("Chi tiết loại nước");
    fireEvent.click(detailSummary);
    const details = within(detailSummary.closest("details")!);
    const originalDetails = within(details.getByText("Phương án gốc").closest("div")!);
    const alternativeDetails = within(details.getByText("Cùng mở đầu, thứ tự F2L khác").closest("div")!);
    expect(originalDetails.getByText("Đã có cặp ở cuối phần mở đầu: BR, BL")).toBeTruthy();
    expect(originalDetails.getByText("F2L FR: 9 nước")).toBeTruthy();
    expect(originalDetails.getByText("F2L FL: 3 nước")).toBeTruthy();
    expect(alternativeDetails.getByText("F2L FL: 3 nước")).toBeTruthy();
    expect(alternativeDetails.getByText("F2L FR: 3 nước")).toBeTruthy();
    expect(originalDetails.getByText("F2L FR: 9 nước").compareDocumentPosition(originalDetails.getByText("F2L FL: 3 nước")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(alternativeDetails.getByText("F2L FL: 3 nước").compareDocumentPosition(alternativeDetails.getByText("F2L FR: 3 nước")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(mocks.solve).toHaveBeenCalledTimes(3);
    expect(select).toHaveAttribute("aria-pressed", "true");
    expect(thirdFollow).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).toBeNull();
    expect(JSON.stringify(localStorage)).toBe(storedBefore);
    expect(JSON.stringify(sessionStorage)).toBe(draftBefore);
  });

  // Real WASM fixtures, then mock only request timing/ownership at the actual Home route.
  let moreFixturePromise: Promise<{ input: string; original: SolverResult; orders: F2LSlot[][]; variants: SolverResult[]; refinedOrder: F2LSlot[]; refined: SolverResult }> | undefined;
  function moreFixture() {
    return moreFixturePromise ??= (async () => {
      const wasm = await import("@solver-wasm/solver_wasm.js");
      const { readFileSync } = await import("node:fs");
      const path = await import("node:path");
      wasm.initSync({ module: readFileSync(path.resolve(import.meta.dirname, "../../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm")) });
      const raw = "U' R B2 U2 L F2 R' D2 L B R' F' L U' L D' B' R' U R2 F' U' F' U2 F2";
      const input = `z2 ${raw} z2`;
      const state = scrambledState(input);
      expect(state).toBe(wasm.scrambleToStickers(raw));
      const { handleWasmRequest } = await import("@/lib/wasmSolverCore");
      const request = { id: 1, kind: "state", value: state, crossColor: "D", opening: "cross", lastLayer: "auto", openingDepth: 8, openingFindResult: false, directNodeBudget: 5000, excludedSlots: [] };
      const solve = (order?: F2LSlot[]): SolverResult => {
        const reply = handleWasmRequest(wasm, { ...request, ...(order ? { f2lSlotOrder: order } : {}) }, () => {});
        if (!("ok" in reply)) throw new Error("Unexpected progress reply");
        if (!reply.ok || typeof reply.output !== "string") throw new Error(reply.error ?? "Missing Solver output");
        // The actual worker serializes the generated WASM result; use the same
        // transport shape consumed by SolverRuntime rather than a mock result.
        return JSON.parse(reply.output) as SolverResult;
      };
      const original = solve();
      const details = verifiedF2lPhaseOrder(original, state, "D")!;
      const slots: F2LSlot[] = ["FR", "FL", "BR", "BL"];
      const orders = slots.filter(slot => slot !== details.phases[0]!.target && !details.openingSlots.includes(slot)).map(first => [first, ...slots.filter(slot => slot !== first)]);
      expect(orders).toHaveLength(3);
      expect(orders[0]).toEqual(sameOpeningSlotOrder(original, "D"));
      const variants = orders.map(order => solve(order));
      for (const [index, candidate] of variants.entries()) {
        expect(isVerifiedOpeningCandidate(candidate, state, "D", "cross", { lastLayer: "auto" })).toBe(true);
        expect(verifiedF2lPhaseOrder(candidate, state, "D")?.phases[0]?.target).toBe(orders[index]?.[0]);
        expect([original, ...variants.slice(0, index)].some(other => sameSolutionSequence(other, candidate))).toBe(false);
      }
      const refinedOrder: F2LSlot[] = ["BR", "FL", "FR", "BL"];
      const refined = solve(refinedOrder);
      expect([original, ...variants].some(other => sameSolutionSequence(other, refined))).toBe(false);
      return { input, original, orders, variants, refinedOrder, refined };
    })();
  }
  async function openMoreComparison() {
    const fixture = await moreFixture();
    mocks.solve.mockResolvedValueOnce(fixture.original).mockResolvedValueOnce(fixture.variants[0]);
    render(<Home />);
    goToInput();
    pickView("Ký hiệu scramble");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: fixture.input } });
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    const panel = within(await screen.findByRole("region", { name: "So sánh lời giải CFOP" }));
    expect(panel.queryByRole("button", { name: "Tìm thêm thứ tự F2L" })).toBeNull();
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm: đổi thứ tự F2L" }));
    const deterministic = await panel.findByRole("button", { name: "Làm theo: Cùng mở đầu, thứ tự F2L khác" });
    return { ...fixture, panel, deterministic };
  }

  it("clears a selected real WASM F2L candidate and ignores late More results across painted Redo and Undo", async () => {
    const { original, variants } = await moreFixture();
    writeStateDraft(original.initial_state);
    mocks.solve.mockResolvedValueOnce(original).mockResolvedValueOnce(variants[0]);
    render(<Home />);
    goToInput();
    fireEvent.click(await screen.findByRole("button", { name: "Về khối đã giải" }));
    await waitFor(() => expect(readStateDraft()).toBe(SOLVED));
    fireEvent.click(screen.getByRole("button", { name: "Hoàn tác" }));
    await waitFor(() => expect(readStateDraft()).toBe(original.initial_state));
    await waitFor(() => expect(screen.getByRole("button", { name: /Giải khối của tôi/ })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    const panel = within(await screen.findByRole("region", { name: "So sánh lời giải CFOP" }));
    expect(mocks.solve.mock.calls[0]?.slice(0, 2)).toEqual(["state", original.initial_state]);
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm: đổi thứ tự F2L" }));
    const selected = await panel.findByRole("button", { name: "Làm theo: Cùng mở đầu, thứ tự F2L khác" });
    fireEvent.click(selected);
    expect(selected).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(screen.getByRole("region", { name: "Làm theo" })).getByRole("button", { name: "Tiếp" }));
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).not.toBeNull();
    let resolve!: (answer: SolverResult) => void;
    mocks.solve.mockReturnValueOnce(new Promise<SolverResult>(done => { resolve = done; }));
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm thứ tự F2L" }));
    await waitFor(() => expect(mocks.solve).toHaveBeenCalledTimes(3));
    const steps = within(screen.getByRole("navigation", { name: "Các bước giải" }));
    fireEvent.click(steps.getByRole("button", { name: "Nhập khối" }));
    const redo = await screen.findByRole("button", { name: "Làm lại" });
    await waitFor(() => expect(redo).toBeEnabled());
    fireEvent.click(redo);
    await waitFor(() => expect(readStateDraft()).toBe(SOLVED));
    expect(steps.getByRole("button", { name: "Làm theo" })).toBeDisabled();
    await act(async () => { resolve(variants[1]!); });
    fireEvent.click(screen.getByRole("button", { name: "Hoàn tác" }));
    await waitFor(() => expect(readStateDraft()).toBe(original.initial_state));
    // Returning to the same facelets cannot revive a stale comparison/replay.
    expect(steps.getByRole("button", { name: "Làm theo" })).toBeDisabled();
    expect(mocks.solve).toHaveBeenCalledTimes(3);
    mocks.solve.mockResolvedValueOnce(original);
    await waitFor(() => expect(screen.getByRole("button", { name: /Giải khối của tôi/ })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    const fresh = within(await screen.findByRole("region", { name: "So sánh lời giải CFOP" }));
    expect(fresh.queryByRole("button", { name: "Làm theo: Cùng mở đầu, thứ tự F2L khác" })).toBeNull();
    expect(fresh.getByRole("button", { name: "Tìm thêm: đổi thứ tự F2L" })).toBeEnabled();
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).toBeNull();
    expect(mocks.solve.mock.calls[3]?.slice(0, 2)).toEqual(["state", original.initial_state]);
    expect(mocks.solve).toHaveBeenCalledTimes(4);
  }, 30_000);

  it("does not revive a stopped painted-state solve after changing and restoring the original draft", async () => {
    const { original } = await moreFixture();
    writeStateDraft(original.initial_state);
    render(<Home />);
    goToInput();
    fireEvent.click(await screen.findByRole("button", { name: "Về khối đã giải" }));
    await waitFor(() => expect(readStateDraft()).toBe(SOLVED));
    fireEvent.click(screen.getByRole("button", { name: "Hoàn tác" }));
    await waitFor(() => expect(readStateDraft()).toBe(original.initial_state));
    let resolve!: (answer: SolverResult) => void;
    mocks.solve.mockReturnValueOnce(new Promise<SolverResult>(done => { resolve = done; }));
    await waitFor(() => expect(screen.getByRole("button", { name: /Giải khối của tôi/ })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    await waitFor(() => expect(mocks.solve).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Làm lại" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Dừng" }));
    fireEvent.click(screen.getByRole("button", { name: "Làm lại" }));
    await waitFor(() => expect(readStateDraft()).toBe(SOLVED));
    fireEvent.click(screen.getByRole("button", { name: "Hoàn tác" }));
    await waitFor(() => expect(readStateDraft()).toBe(original.initial_state));
    await act(async () => { resolve(original); });
    const steps = within(screen.getByRole("navigation", { name: "Các bước giải" }));
    expect(steps.getByRole("button", { name: "Làm theo" })).toBeDisabled();
    expect(mocks.solve).toHaveBeenCalledTimes(1);
  }, 30_000);

  async function secondTargetWitness() {
    const wasm = await import("@solver-wasm/solver_wasm.js");
    const { readFileSync } = await import("node:fs");
    const path = await import("node:path");
    wasm.initSync({ module: readFileSync(path.resolve(import.meta.dirname, "../../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm")) });
    // Frozen independent holdout row 15, B Cross: one more target order saves
    // 11 written turns and 2 rotations versus the best current canonical path.
    const input = "R2 F2 U F' L2 R D2 R2 D2 F' L' U L D2 L2 R2 L2 F2 B' L D R U' R F2";
    const state = scrambledState(input), color = "B" as const;
    const { handleWasmRequest } = await import("@/lib/wasmSolverCore");
    const request = { id: 1, kind: "state", value: state, crossColor: color, opening: "cross", lastLayer: "auto", openingDepth: 8, openingFindResult: false, directNodeBudget: 5000, excludedSlots: [] };
    const solve = (order?: F2LSlot[]): SolverResult => {
      const reply = handleWasmRequest(wasm, { ...request, ...(order ? { f2lSlotOrder: order } : {}) }, () => {});
      if (!("ok" in reply) || !reply.ok || typeof reply.output !== "string") throw new Error("Expected real solved worker response");
      return JSON.parse(reply.output) as SolverResult;
    };
    const original = solve(), first = verifiedF2lPhaseOrder(original, state, color)!.phases[0]!.target;
    const slots: F2LSlot[] = ["FR", "FL", "BR", "BL"];
    const orders = slots.filter(slot => slot !== first).map(slot => [slot, ...slots.filter(s => s !== slot)]);
    const variants = orders.map(order => solve(order));
    const refinedOrder: F2LSlot[] = ["FL", "BR", "FR", "BL"];
    const refined = solve(refinedOrder);
    const best = variants.find((_, index) => orders[index]!.join(" ") === "FL FR BR BL")!;
    expect(best).toBeDefined();
    expect(best.trace.filter(step => !/^[xyz]/.test(step.move))).toHaveLength(51);
    expect(refined.trace.filter(step => !/^[xyz]/.test(step.move))).toHaveLength(40);
    expect(refined.phases.slice(0, 2)).toEqual(best.phases.slice(0, 2));
    expect(secondTargetSlotOrder(best, state, color)).toEqual(refinedOrder);
    expect(isVerifiedSecondTargetCandidate(best, refined, state, color, "cross", { lastLayer: "auto" }, refinedOrder)).toBe(true);
    expect(isVerifiedSecondTargetCandidate(best, refined, state, color, "cross", { lastLayer: "auto" }, ["FL", "FR", "BR", "BL"])).toBe(false);
    expect(isVerifiedSecondTargetCandidate(best, variants.find(variant => !sameSolutionSequence(variant, best))!, state, color, "cross", { lastLayer: "auto" }, refinedOrder)).toBe(false);
    return { input, color, state, original, orders, variants, refinedOrder, refined };
  }

  it("adds exactly one verified second-target path through the explicit Find More action", async () => {
    const { input, color, state, original, orders, variants, refinedOrder, refined } = await secondTargetWitness();
    localStorage.setItem("cfop-app-solver-settings-v1", JSON.stringify({ crossColor: color, opening: "cross", lastLayer: "auto" }));
    window.history.replaceState(null, "", "/learn/solve?" + new URLSearchParams({ k: "cfop", s: input }));
    mocks.solve.mockResolvedValueOnce(original).mockResolvedValueOnce(variants[0]);
    render(<Home />);
    const panel = within(await screen.findByRole("region", { name: "So sánh lời giải CFOP" }));
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm: đổi thứ tự F2L" }));
    const deterministic = await panel.findByRole("button", { name: "Làm theo: Cùng mở đầu, thứ tự F2L khác" });
    fireEvent.click(deterministic);
    fireEvent.click(within(screen.getByRole("region", { name: "Làm theo" })).getByRole("button", { name: "Tiếp" }));
    const cursor = screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')?.textContent;
    const share = document.querySelector("[data-share-url]")?.getAttribute("data-share-url");
    const storage = JSON.stringify(localStorage), draft = JSON.stringify(sessionStorage);
    expect(mocks.solve).toHaveBeenCalledTimes(2);
    mocks.solve.mockResolvedValueOnce(variants[1]).mockResolvedValueOnce(variants[2]).mockResolvedValueOnce(refined);
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm thứ tự F2L" }));
    const refinedButton = await panel.findByRole("button", { name: "Làm theo: Cùng mở đầu: F2L FL → BR" });
    expect(mocks.solve).toHaveBeenCalledTimes(5);
    expect(mocks.solve.mock.calls[2]?.[10]).toEqual(orders[1]);
    expect(mocks.solve.mock.calls[3]?.[10]).toEqual(orders[2]);
    expect(mocks.solve.mock.calls[4]?.[10]).toEqual(refinedOrder);
    expect(panel.getAllByRole("article")).toHaveLength(5);
    expect(panel.queryByRole("button", { name: "Tìm thêm thứ tự F2L" })).toBeNull();
    expect(deterministic).toHaveAttribute("aria-pressed", "true");
    expect(refinedButton).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')?.textContent).toBe(cursor);
    expect(document.querySelector("[data-share-url]")).toHaveAttribute("data-share-url", share);
    expect(JSON.stringify(localStorage)).toBe(storage);
    expect(JSON.stringify(sessionStorage)).toBe(draft);
    fireEvent.click(panel.getByRole("button", { name: "Sao chép bảng so sánh" }));
    await waitFor(() => expect((mocks.copy.mock.lastCall![0] as string).match(/Toàn bộ \(/g)).toHaveLength(5));
    expect(mocks.copy.mock.lastCall![0]).toContain("Cùng mở đầu: F2L FL → BR");
    fireEvent.click(refinedButton);
    const held = heldNotationResult(refined, color), raw = held.trace.map(step => step.move).join(" ");
    expect(refinedButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).toBeNull();
    expect(applyFastMoves(orientForCross(state, color), raw)).toBe(orientForCross(refined.final_state, color));
    fireEvent.click(within(document.querySelector("[data-share-url]")!.parentElement!).getByRole("button", { name: "Sao chép lời giải" }));
    expect(mocks.copy).toHaveBeenLastCalledWith(expect.stringContaining(`Toàn bộ (${held.trace.length}): ${raw}`));
  }, 30_000);

  it("searches two remaining first targets and at most one second-target path sequentially, keeps playback and copies the verified distinct shortlist", async () => {
    const { panel, deterministic, orders, variants, refined, refinedOrder } = await openMoreComparison();
    fireEvent.click(deterministic);
    fireEvent.click(within(screen.getByRole("region", { name: "Làm theo" })).getByRole("button", { name: "Tiếp" }));
    const cursor = screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')?.textContent;
    const storage = JSON.stringify(localStorage), draft = JSON.stringify(sessionStorage);
    let resolve!: (value: SolverResult) => void;
    mocks.solve.mockReturnValueOnce(new Promise<SolverResult>(done => { resolve = done; })).mockResolvedValueOnce(variants[2]).mockResolvedValueOnce(refined);
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm thứ tự F2L" }));
    await waitFor(() => expect(mocks.solve).toHaveBeenCalledTimes(3));
    expect(mocks.solve.mock.calls[2]).toEqual([...mocks.solve.mock.calls[0]!, undefined, orders[1]]);
    expect(panel.getByRole("button", { name: "Dừng" })).toBeVisible();
    await act(async () => { resolve(variants[1]!); });
    const extra = await panel.findByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[2]![0]}` });
    const secondTarget = await panel.findByRole("button", { name: "Làm theo: Cùng mở đầu: F2L BR → FL" });
    expect(mocks.solve).toHaveBeenCalledTimes(5);
    expect(mocks.solve.mock.calls[3]).toEqual([...mocks.solve.mock.calls[0]!, undefined, orders[2]]);
    expect(mocks.solve.mock.calls[4]).toEqual([...mocks.solve.mock.calls[0]!, undefined, refinedOrder]);
    expect(secondTarget).toHaveAttribute("aria-pressed", "false");
    expect(panel.getAllByRole("article")).toHaveLength(5);
    expect(panel.queryByRole("button", { name: "Tìm thêm thứ tự F2L" })).toBeNull();
    expect(deterministic).toHaveAttribute("aria-pressed", "true");
    expect(extra).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')?.textContent).toBe(cursor);
    fireEvent.click(panel.getByRole("button", { name: "Sao chép bảng so sánh" }));
    await waitFor(() => expect((mocks.copy.mock.lastCall![0] as string).match(/Toàn bộ \(/g)).toHaveLength(5));
    const report = mocks.copy.mock.lastCall![0] as string;
    expect(report).toContain(`Cùng mở đầu: F2L ${orders[1]![0]}`);
    expect(report).toContain(`Cùng mở đầu: F2L ${orders[2]![0]}`);
    expect(report).toContain("Cùng mở đầu: F2L BR → FL");
    expect(JSON.stringify(localStorage)).toBe(storage);
    expect(JSON.stringify(sessionStorage)).toBe(draft);
    fireEvent.click(extra);
    expect(extra).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).toBeNull();
  }, 30_000);

  it("cancels an in-flight extra target without accepting it or retrying it, leaving only the unstarted target", async () => {
    const { panel, deterministic, orders, variants } = await openMoreComparison();
    let resolve!: (value: SolverResult) => void;
    mocks.solve.mockReturnValueOnce(new Promise<SolverResult>(done => { resolve = done; }));
    const search = panel.getByRole("button", { name: "Tìm thêm thứ tự F2L" });
    search.focus();
    fireEvent.click(search);
    const cancel = await panel.findByRole("button", { name: "Dừng" });
    fireEvent.click(cancel);
    await act(async () => { resolve(variants[1]!); });
    expect(panel.queryByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[1]![0]}` })).toBeNull();
    expect(mocks.solve).toHaveBeenCalledTimes(3);
    const remaining = await panel.findByRole("button", { name: "Tìm thêm thứ tự F2L" });
    expect(remaining).toHaveFocus();
    mocks.solve.mockResolvedValueOnce(variants[2]);
    fireEvent.click(remaining);
    await panel.findByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[2]![0]}` });
    expect(mocks.solve).toHaveBeenCalledTimes(4);
    expect(mocks.solve.mock.calls[3]?.[10]).toEqual(orders[2]);
    expect(panel.queryByRole("button", { name: "Tìm thêm thứ tự F2L" })).toBeNull();
    expect(deterministic).toHaveAttribute("aria-pressed", "false");
    expect(panel.getByRole("button", { name: "Làm theo: Phương án gốc" })).toHaveAttribute("aria-pressed", "true");
  }, 30_000);

  it("preserves a verified first extra when stopping the second and ignores the late second response", async () => {
    const { panel, orders, variants } = await openMoreComparison();
    let resolve!: (value: SolverResult) => void;
    mocks.solve.mockResolvedValueOnce(variants[1]).mockReturnValueOnce(new Promise<SolverResult>(done => { resolve = done; }));
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm thứ tự F2L" }));
    await panel.findByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[1]![0]}` });
    await waitFor(() => expect(mocks.solve).toHaveBeenCalledTimes(4));
    fireEvent.click(panel.getByRole("button", { name: "Dừng" }));
    await act(async () => { resolve(variants[2]!); });
    expect(panel.getByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[1]![0]}` })).toBeVisible();
    expect(panel.queryByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[2]![0]}` })).toBeNull();
    expect(panel.queryByRole("button", { name: "Tìm thêm thứ tự F2L" })).toBeNull();
    expect(mocks.solve).toHaveBeenCalledTimes(4);
  }, 30_000);

  it("cancels the optional second-target search without losing either first target or accepting a late result", async () => {
    const { panel, orders, variants, refined } = await openMoreComparison();
    let resolve!: (value: SolverResult) => void;
    mocks.solve.mockResolvedValueOnce(variants[1]).mockResolvedValueOnce(variants[2])
      .mockReturnValueOnce(new Promise<SolverResult>(done => { resolve = done; }));
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm thứ tự F2L" }));
    await waitFor(() => expect(mocks.solve).toHaveBeenCalledTimes(5));
    fireEvent.click(panel.getByRole("button", { name: "Dừng" }));
    await act(async () => { resolve(refined); });
    expect(panel.getByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[1]![0]}` })).toBeVisible();
    expect(panel.getByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[2]![0]}` })).toBeVisible();
    expect(panel.queryByRole("button", { name: "Làm theo: Cùng mở đầu: F2L BR → FL" })).toBeNull();
    expect(panel.getAllByRole("article")).toHaveLength(4);
    expect(panel.queryByRole("button", { name: "Tìm thêm thứ tự F2L" })).toBeNull();
    expect(mocks.solve).toHaveBeenCalledTimes(5);
  }, 30_000);

  it("ignores the optional second-target response after leaving Follow and editing the scramble", async () => {
    const { panel, variants, refined } = await openMoreComparison();
    let resolve!: (value: SolverResult) => void;
    mocks.solve.mockResolvedValueOnce(variants[1]).mockResolvedValueOnce(variants[2])
      .mockReturnValueOnce(new Promise<SolverResult>(done => { resolve = done; }));
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm thứ tự F2L" }));
    await waitFor(() => expect(mocks.solve).toHaveBeenCalledTimes(5));
    const steps = within(screen.getByRole("navigation", { name: "Các bước giải" }));
    fireEvent.click(steps.getByRole("button", { name: /Nhập khối/ }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "R" } });
    await act(async () => { resolve(refined); });
    expect(screen.queryByRole("region", { name: "So sánh lời giải CFOP" })).toBeNull();
    expect(steps.getByRole("button", { name: /Làm theo/ })).toBeDisabled();
    expect(mocks.solve).toHaveBeenCalledTimes(5);
  }, 30_000);

  it("deduplicates the optional second-target result without losing existing candidates or retrying", async () => {
    const { panel, variants } = await openMoreComparison();
    mocks.solve.mockResolvedValueOnce(variants[1]).mockResolvedValueOnce(variants[2]).mockResolvedValueOnce(variants[2]);
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm thứ tự F2L" }));
    expect(await panel.findByRole("alert")).toHaveTextContent("2/3");
    expect(panel.getAllByRole("article")).toHaveLength(4);
    expect(panel.queryByRole("button", { name: "Làm theo: Cùng mở đầu: F2L BR → FL" })).toBeNull();
    expect(panel.queryByRole("button", { name: "Tìm thêm thứ tự F2L" })).toBeNull();
    expect(mocks.solve).toHaveBeenCalledTimes(5);
  }, 30_000);

  it("does not start a second-target request when the original settings are outside the measured scope", async () => {
    localStorage.setItem("cfop-app-solver-settings-v1", JSON.stringify({ crossColor: "D", opening: "cross", lastLayer: "auto", openingDepth: 9 }));
    const { panel, orders, variants } = await openMoreComparison();
    mocks.solve.mockResolvedValueOnce(variants[1]).mockResolvedValueOnce(variants[2]);
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm thứ tự F2L" }));
    await panel.findByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[2]![0]}` });
    await waitFor(() => expect(panel.queryByRole("button", { name: "Dừng" })).toBeNull());
    expect(mocks.solve).toHaveBeenCalledTimes(4);
    expect(panel.getAllByRole("article")).toHaveLength(4);
    expect(panel.queryByRole("button", { name: "Tìm thêm thứ tự F2L" })).toBeNull();
  }, 30_000);

  it("rejects a duplicate or invalid extra but retains the other verified target without selecting it", async () => {
    const { panel, orders, variants } = await openMoreComparison();
    mocks.solve.mockResolvedValueOnce(variants[0]).mockResolvedValueOnce(variants[2]);
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm thứ tự F2L" }));
    await panel.findByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[2]![0]}` });
    expect(panel.queryByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[1]![0]}` })).toBeNull();
    expect(panel.getByRole("alert")).toHaveTextContent("1/2");
    expect(panel.getAllByRole("article")).toHaveLength(3);
    expect(panel.getByRole("button", { name: "Làm theo: Phương án gốc" })).toHaveAttribute("aria-pressed", "true");
  }, 30_000);

  function asXCross(candidate: SolverResult): SolverResult {
    const [opening, pair, ...after] = candidate.phases;
    const slot = pair!.name.slice(4);
    const name = `xcross_${slot}`;
    const result: SolverResult = {
      ...candidate,
      opening: { requested: "xcross", target: "xcross", achieved: "xcross", attempts: ["xcross"], fallback_count: 0, did_fallback: false },
      phases: [{ ...pair!, name, algorithm: [opening!.algorithm, pair!.algorithm].filter(Boolean).join(" "),
        moves: [...opening!.moves, ...pair!.moves], start: opening!.start }, ...after],
      trace: candidate.trace.map((step, index) => index < pair!.end ? { ...step, phase: name } : step),
    };
    expect(isVerifiedOpeningCandidate(result, candidate.initial_state, "D", "xcross", { lastLayer: "auto" })).toBe(true);
    expect(sameSolutionSequence(result, candidate)).toBe(true);
    return result;
  }

  it("rejects an otherwise verified extra that duplicates an admitted XCross solution", async () => {
    const { panel, orders, variants } = await openMoreComparison();
    mocks.solve.mockResolvedValueOnce(asXCross(variants[1]!));
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm: XCROSS" }));
    await panel.findByRole("button", { name: "Làm theo: Phương án khác" });
    mocks.solve.mockResolvedValueOnce(variants[1]).mockResolvedValueOnce(variants[2]);
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm thứ tự F2L" }));
    await panel.findByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[2]![0]}` });
    expect(panel.queryByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[1]![0]}` })).toBeNull();
    expect(panel.getByRole("alert")).toHaveTextContent("1/2");
    expect(panel.getAllByRole("article")).toHaveLength(4);
    expect(mocks.solve).toHaveBeenCalledTimes(5);
  }, 30_000);

  it("keeps an admitted extra if a later XCross query returns its identical sequence", async () => {
    const { panel, orders, variants, refined } = await openMoreComparison();
    mocks.solve.mockResolvedValueOnce(variants[1]).mockResolvedValueOnce(variants[2]).mockResolvedValueOnce(refined);
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm thứ tự F2L" }));
    await panel.findByRole("button", { name: "Làm theo: Cùng mở đầu: F2L BR → FL" });
    const follow = await panel.findByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[2]![0]}` });
    fireEvent.click(follow);
    mocks.solve.mockResolvedValueOnce(asXCross(variants[2]!));
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm: XCROSS" }));
    expect(await panel.findByRole("alert")).toHaveTextContent(/cùng chuỗi nước/);
    expect(panel.getAllByRole("article")).toHaveLength(5);
    expect(follow).toHaveAttribute("aria-pressed", "true");
    expect(panel.queryByRole("button", { name: "Làm theo: Phương án khác" })).toBeNull();
  }, 30_000);

  it("retains the original if both extra requests fail verification or the engine rejects them, and does not retry automatically", async () => {
    const { panel, variants } = await openMoreComparison();
    mocks.solve.mockRejectedValueOnce(new Error("test engine failure"))
      .mockResolvedValueOnce({ ...variants[2]!, initial_state: SOLVED });
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm thứ tự F2L" }));
    expect(await panel.findByRole("alert")).toHaveTextContent(/Không tìm được thêm phương án F2L khác biệt đã kiểm chứng/);
    expect(panel.getAllByRole("article")).toHaveLength(2);
    expect(panel.getByRole("button", { name: "Làm theo: Phương án gốc" })).toHaveAttribute("aria-pressed", "true");
    expect(panel.queryByRole("button", { name: "Tìm thêm thứ tự F2L" })).toBeNull();
    expect(mocks.solve).toHaveBeenCalledTimes(4);
  }, 30_000);

  it("does not start another target or restore the comparison after changing the input during the first extra request", async () => {
    const { panel, variants } = await openMoreComparison();
    let resolve!: (result: SolverResult) => void;
    mocks.solve.mockReturnValueOnce(new Promise<SolverResult>(done => { resolve = done; }));
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm thứ tự F2L" }));
    await waitFor(() => expect(mocks.solve).toHaveBeenCalledTimes(3));
    const steps = within(screen.getByRole("navigation", { name: "Các bước giải" }));
    fireEvent.click(steps.getByRole("button", { name: /Nhập khối/ }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "R" } });
    await act(async () => { resolve(variants[1]!); });
    expect(screen.queryByRole("region", { name: "So sánh lời giải CFOP" })).toBeNull();
    expect(steps.getByRole("button", { name: /Làm theo/ })).toBeDisabled();
    expect(mocks.solve).toHaveBeenCalledTimes(3);
  }, 30_000);

  it("does not commit a second response after leaving Follow while keeping the already verified first", async () => {
    const { panel, orders, variants } = await openMoreComparison();
    let resolve!: (result: SolverResult) => void;
    mocks.solve.mockResolvedValueOnce(variants[1]).mockReturnValueOnce(new Promise<SolverResult>(done => { resolve = done; }));
    fireEvent.click(panel.getByRole("button", { name: "Tìm thêm thứ tự F2L" }));
    await panel.findByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[1]![0]}` });
    await waitFor(() => expect(mocks.solve).toHaveBeenCalledTimes(4));
    const steps = within(screen.getByRole("navigation", { name: "Các bước giải" }));
    fireEvent.click(steps.getByRole("button", { name: /Nhập khối/ }));
    await act(async () => { resolve(variants[2]!); });
    fireEvent.click(steps.getByRole("button", { name: /Làm theo/ }));
    const restored = within(await screen.findByRole("region", { name: "So sánh lời giải CFOP" }));
    expect(restored.getByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[1]![0]}` })).toBeVisible();
    expect(restored.queryByRole("button", { name: `Làm theo: Cùng mở đầu: F2L ${orders[2]![0]}` })).toBeNull();
    expect(mocks.solve).toHaveBeenCalledTimes(4);
  }, 30_000);

  it("allows a cancelled same-opening search to be retried without ranking a late result", async () => {
    const original = sameOpeningFixture("D"), alternate = sameOpeningFixture("D", true);
    original.last_layer.requested = alternate.last_layer.requested = "auto";
    mocks.solve.mockResolvedValueOnce(original);
    render(<Home />);
    goToInput();
    pickView("Ký hiệu scramble");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "z2 R U R' L' U' L z2" } });
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    const panel = within(await screen.findByRole("region", { name: "So sánh lời giải CFOP" }));
    let resolve!: (result: SolverResult) => void;
    mocks.solve.mockReturnValueOnce(new Promise<SolverResult>(done => { resolve = done; }));
    const search = panel.getByRole("button", { name: "Tìm thêm: đổi thứ tự F2L" });
    search.focus();
    fireEvent.click(search);
    const cancel = await panel.findByRole("button", { name: "Dừng" });
    expect(cancel).toHaveFocus();
    fireEvent.click(cancel);
    resolve(alternate);
    const retry = await panel.findByRole("button", { name: "Tìm thêm: đổi thứ tự F2L" });
    expect(retry).toHaveFocus();
    expect(panel.queryByText(/^Hạng \d/)).not.toBeInTheDocument();
    expect(panel.queryByRole("button", { name: "Làm theo: Cùng mở đầu, thứ tự F2L khác" })).not.toBeInTheDocument();
    mocks.solve.mockResolvedValueOnce(alternate);
    fireEvent.click(retry);
    const follow = await panel.findByRole("button", { name: "Làm theo: Cùng mở đầu, thứ tự F2L khác" });
    expect(follow).toHaveAttribute("aria-pressed", "false");
    expect(panel.getByText("Hạng 1/2")).toBeInTheDocument();
    expect(mocks.solve).toHaveBeenCalledTimes(3);
    expect(mocks.solve.mock.calls[2]).toEqual(mocks.solve.mock.calls[1]);
  });

  it("labels the engine fallback and does not offer a duplicate sequence as another playable result", async () => {
    const compare = await solveForComparison();
    mocks.solve.mockResolvedValueOnce(comparisonFixture(["L'"], "xcross", "cross"));
    fireEvent.click(compare.getByRole("button", { name: "Tìm thêm: XCROSS" }));
    expect(await compare.findByText(/Yêu cầu XCROSS · đạt CROSS/)).toBeInTheDocument();
    expect(compare.getByText(/cùng chuỗi nước/)).toBeInTheDocument();
    expect(compare.queryByText(/^Hạng \d/)).not.toBeInTheDocument();
    expect(compare.getByText("Trùng phương án gốc (không xếp hạng riêng)")).toBeInTheDocument();
    expect(compare.queryByText(/So với phương án gốc:/)).not.toBeInTheDocument();
    expect(compare.queryByRole("button", { name: "Làm theo: Phương án khác" })).not.toBeInTheDocument();
  });

  it("rejects an alternative that fails independent replay and leaves the first result playable", async () => {
    const compare = await solveForComparison();
    const bad = comparisonFixture(["U", "U'", "L'"], "xcross");
    bad.trace[0]!.state = SOLVED;
    mocks.solve.mockResolvedValueOnce(bad);
    fireEvent.click(compare.getByRole("button", { name: "Tìm thêm: XCROSS" }));
    expect(await compare.findByRole("alert")).toHaveTextContent(/Không thể kiểm tra/);
    expect(compare.queryByText("Phương án khác")).not.toBeInTheDocument();
    expect(screen.getByTestId("follow-moves")).toHaveTextContent("L'");
  });

  it("rejects an otherwise replayable response for the wrong requested opening", async () => {
    const compare = await solveForComparison();
    // This is a genuine same-state solved sequence, but Cross is not the
    // requested alternate XCROSS job.
    mocks.solve.mockResolvedValueOnce(comparisonFixture(["U", "U'", "L'"], "cross"));
    const next = within(screen.getByRole("region", { name: "Làm theo" })).getByRole("button", { name: "Tiếp" });
    fireEvent.click(next);
    fireEvent.click(compare.getByRole("button", { name: "Tìm thêm: XCROSS" }));
    expect(await compare.findByRole("alert")).toHaveTextContent(/Không thể kiểm tra/);
    expect(compare.queryByRole("button", { name: "Làm theo: Phương án khác" })).not.toBeInTheDocument();
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).toHaveTextContent("L'");
  });

  it("rejects an otherwise replayable alternate for a different requested last-layer strategy", async () => {
    const compare = await solveForComparison();
    const wrong = comparisonFixture(["U", "U'", "L'"], "xcross");
    // The original run requested Auto. This candidate is a valid solution
    // from the same cube but did not use that same last-layer request.
    wrong.last_layer.requested = "oll_pll";
    mocks.solve.mockResolvedValueOnce(wrong);
    const next = within(screen.getByRole("region", { name: "Làm theo" })).getByRole("button", { name: "Tiếp" });
    fireEvent.click(next);
    fireEvent.click(compare.getByRole("button", { name: "Tìm thêm: XCROSS" }));
    expect(await compare.findByRole("alert")).toHaveTextContent(/Không thể kiểm tra/);
    expect(mocks.solve.mock.calls[1]?.[5]).toBe("auto");
    expect(compare.queryByRole("button", { name: "Làm theo: Phương án khác" })).not.toBeInTheDocument();
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).toHaveTextContent("L'");
  });

  it("cancels in flight without replacing the original or accepting a stale response", async () => {
    const compare = await solveForComparison();
    let resolve!: (result: SolverResult) => void;
    mocks.solve.mockReturnValueOnce(new Promise<SolverResult>(done => { resolve = done; }));
    const search = compare.getByRole("button", { name: "Tìm thêm: XCROSS" });
    search.focus();
    fireEvent.click(search);
    const cancel = await compare.findByRole("button", { name: "Dừng" });
    expect(cancel).toHaveFocus();
    fireEvent.click(cancel);
    resolve(comparisonFixture(["U", "U'", "L'"], "xcross"));
    await waitFor(() => expect(compare.getByRole("button", { name: "Tìm thêm: XCROSS" })).toBeEnabled());
    expect(compare.getByRole("button", { name: "Tìm thêm: XCROSS" })).toHaveFocus();
    expect(compare.getByRole("alert")).toHaveTextContent(/Đã dừng/);
    expect(compare.queryByText(/^Hạng \d/)).not.toBeInTheDocument();
    expect(compare.queryByRole("button", { name: "Làm theo: Phương án khác" })).not.toBeInTheDocument();
  });

  it("invalidates both candidates when the user changes the source scramble", async () => {
    const compare = await solveForComparison();
    let resolve!: (result: SolverResult) => void;
    mocks.solve.mockReturnValueOnce(new Promise<SolverResult>(done => { resolve = done; }));
    fireEvent.click(compare.getByRole("button", { name: "Tìm thêm: XCROSS" }));
    await compare.findByRole("button", { name: "Dừng" });
    const wizard = within(screen.getByRole("navigation", { name: "Các bước giải" }));
    fireEvent.click(wizard.getByRole("button", { name: /Nhập khối/ }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "R U" } });
    resolve(comparisonFixture(["U", "U'", "L'"], "xcross"));
    await waitFor(() => expect(wizard.getByRole("button", { name: /Làm theo/ })).toBeDisabled());
    expect(screen.queryByRole("region", { name: "So sánh lời giải CFOP" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("R U");
  });

  it("verifies an entered solution from the original held state, not the playback cursor, without touching data", async () => {
    const compare = await solveForComparison();
    const user = within(screen.getByRole("region", { name: "So sánh lời giải của bạn" }));
    const next = within(screen.getByRole("region", { name: "Làm theo" })).getByRole("button", { name: "Tiếp" });
    fireEvent.click(next);
    expect(screen.getAllByRole("region", { name: /^So sánh lời giải của bạn$/ })).toHaveLength(1);
    expect(screen.getAllByRole("region", { name: /^Viết lại ký hiệu bỏ xoay cả khối$/ })).toHaveLength(1);
    const shareUrl = document.querySelector("[data-share-url]")?.getAttribute("data-share-url");
    const storedBefore = JSON.stringify(localStorage);
    const draftBefore = JSON.stringify(sessionStorage);
    expect(user.queryByTestId("user-solution-metrics")).not.toBeInTheDocument();
    fireEvent.click(user.getByRole("button", { name: "Nhập lời giải của bạn" }));
    const field = user.getByRole("textbox", { name: "Chuỗi nước giải hoàn chỉnh" });
    const verify = user.getByRole("button", { name: "Kiểm tra và so sánh" });
    fireEvent.change(field, { target: { value: "L'" } });
    expect(user.queryByTestId("user-solution-metrics")).not.toBeInTheDocument();
    fireEvent.click(verify);
    expect(user.getByTestId("user-solution-metrics")).toBeInTheDocument();
    expect(user.getByRole("status")).toHaveTextContent(/Cả hai chuỗi/);
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).toHaveTextContent("L'");
    expect(mocks.solve).toHaveBeenCalledTimes(1);
    expect(document.querySelector("[data-share-url]")).toHaveAttribute("data-share-url", shareUrl);
    expect(JSON.stringify(localStorage)).toBe(storedBefore);
    expect(JSON.stringify(sessionStorage)).toBe(draftBefore);

    // A new engine selection cannot leave a stale comparison displayed.
    mocks.solve.mockResolvedValueOnce(comparisonFixture(["U", "U'", "L'"], "xcross"));
    fireEvent.click(compare.getByRole("button", { name: "Tìm thêm: XCROSS" }));
    fireEvent.click(await compare.findByRole("button", { name: "Làm theo: Phương án khác" }));
    expect(screen.getAllByRole("region", { name: /^So sánh lời giải của bạn$/ })).toHaveLength(1);
    expect(screen.getAllByRole("region", { name: /^Viết lại ký hiệu bỏ xoay cả khối$/ })).toHaveLength(1);
    expect(user.queryByTestId("user-solution-metrics")).not.toBeInTheDocument();
    expect(user.getByRole("status")).toHaveTextContent(/Phương án bộ giải đã đổi/);
    expect(field).toHaveValue("L'");
    fireEvent.click(verify);
    expect(user.getByTestId("user-solution-metrics")).toBeInTheDocument();
    const turns = within(user.getByRole("row", { name: /Nước xoay 3 1/ }));
    expect(turns.getAllByRole("cell").map(cell => cell.textContent)).toEqual(["3", "1"]);
    expect(mocks.solve).toHaveBeenCalledTimes(2);

    fireEvent.change(field, { target: { value: "R" } });
    expect(user.queryByTestId("user-solution-metrics")).not.toBeInTheDocument();
    fireEvent.click(verify);
    expect(user.getByRole("alert")).toHaveTextContent(/chưa giải xong/);
    expect(user.queryByTestId("user-solution-metrics")).not.toBeInTheDocument();
    fireEvent.change(field, { target: { value: "R Q" } });
    fireEvent.click(verify);
    expect(user.getByRole("alert")).toHaveTextContent(/ký hiệu nước đi không hợp lệ/);
    expect(user.queryByTestId("user-solution-metrics")).not.toBeInTheDocument();
    expect(mocks.solve).toHaveBeenCalledTimes(2);
  });

  it("rewrites and copies only a selected solution's notation, leaving replay/share and storage intact", async () => {
    mocks.solve.mockResolvedValueOnce(comparisonFixture(["x", "x'", "L'"]));
    render(<Home />);
    goToInput();
    pickView("Ký hiệu scramble");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "R" } });
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    const region = within(await screen.findByRole("region", { name: "Viết lại ký hiệu bỏ xoay cả khối" }));
    const next = within(screen.getByRole("region", { name: "Làm theo" })).getByRole("button", { name: "Tiếp" });
    fireEvent.click(next);
    const storedBefore = JSON.stringify(localStorage);
    const draftBefore = JSON.stringify(sessionStorage);
    const shareUrl = document.querySelector("[data-share-url]")?.getAttribute("data-share-url");
    expect(region.queryByTestId("rotation-free-notation")).not.toBeInTheDocument();
    fireEvent.click(region.getByRole("button", { name: "Kiểm tra và bỏ ký hiệu x/y/z" }));
    expect(region.getByTestId("rotation-free-moves")).toHaveTextContent("L'");
    expect(region.getByRole("status")).toHaveTextContent(/Đã kiểm tra/);
    expect(screen.getByTestId("follow-moves").querySelector('[aria-current="step"]')).toHaveTextContent("x");
    expect(document.querySelector("[data-share-url]")).toHaveAttribute("data-share-url", shareUrl);
    expect(mocks.solve).toHaveBeenCalledTimes(1);
    fireEvent.click(region.getByRole("button", { name: "Sao chép chuỗi mới (không xoay cuối)" }));
    expect(mocks.copy).toHaveBeenLastCalledWith("L'");
    expect(JSON.stringify(localStorage)).toBe(storedBefore);
    expect(JSON.stringify(sessionStorage)).toBe(draftBefore);

    const compare = within(screen.getByRole("region", { name: "So sánh lời giải CFOP" }));
    mocks.solve.mockResolvedValueOnce(comparisonFixture(["L'"], "xcross"));
    fireEvent.click(compare.getByRole("button", { name: "Tìm thêm: XCROSS" }));
    fireEvent.click(await compare.findByRole("button", { name: "Làm theo: Phương án khác" }));
    expect(region.queryByTestId("rotation-free-notation")).not.toBeInTheDocument();
    fireEvent.click(region.getByRole("button", { name: "Kiểm tra và bỏ ký hiệu x/y/z" }));
    expect(region.getByRole("status")).toHaveTextContent(/không có ký hiệu/);
    expect(region.queryByTestId("rotation-free-notation")).not.toBeInTheDocument();
    expect(mocks.solve).toHaveBeenCalledTimes(2);
  });

  it("solves with Fewest Moves (FM) through the same cube input", async () => {
    render(<Home />);
    goToInput(/^FM/);
    pickView("Ký hiệu scramble");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "R U R'" } });
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));

    await waitFor(() => expect(mocks.short).toHaveBeenCalledWith("333fm", "R U R'"));
    expect((await screen.findAllByText(/FM \(Fewest Moves\) · 3 nước/)).length).toBeGreaterThan(0);
    expect(screen.getByTestId("solution-stage")).toBeInTheDocument();
    expect(mocks.solve).not.toHaveBeenCalled();
    expect(within(screen.getByTestId("follow-moves")).getAllByRole("button")).toHaveLength(3);
  });

  it("solves with Roux through the same steps and shows its own stages", async () => {
    mocks.short.mockResolvedValue({
      scramble: "R U R'",
      solution: "L U L' R U R' M U M'",
      moves: 9,
      phases: [
        { name: "First Block", moves: ["L", "U", "L'"] },
        { name: "Second Block", moves: ["R", "U", "R'"] },
        { name: "CMLL", moves: [] },
        { name: "LSE", moves: ["M", "U", "M'"] },
      ],
    });
    render(<Home />);
    goToInput(/^Roux/);
    pickView("Ký hiệu scramble");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "R U R'" } });
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));

    await waitFor(() => expect(mocks.short).toHaveBeenCalledWith("333roux", "R U R'"));
    expect(await screen.findByText(/^Bước 1 \/ 3 · 3 nước$/)).toBeInTheDocument();
    expect(screen.getAllByText("First Block (FB)").length).toBeGreaterThan(0);
    const all = within(screen.getByTestId("full-solution"));
    for (const stage of ["First Block (FB)", "Second Block (SB)", "LSE (sáu cạnh cuối)"])
      expect(all.getByText(stage)).toBeInTheDocument();
    expect(all.queryByText(/CMLL/)).not.toBeInTheDocument();
  });

  it("builds a 3-Style memo and renders the BLD report from the BLD method card", async () => {
    mocks.bld.mockResolvedValue(bldResult());
    render(<Home />);

    goToInput(/^3×3 BLD/);
    // Máy CI chạy cả bộ test cùng lúc có khi treo tiến trình này hơn 5 giây, trước cả lúc hẹn giờ kiểm tra khối kịp chạy.
    await waitFor(() => expect(screen.getByRole("button", { name: /Tạo ghi nhớ 3-Style/ })).toBeEnabled(), { timeout: 20_000 });
    fireEvent.click(screen.getByRole("button", { name: /Tạo ghi nhớ 3-Style/ }));

    await waitFor(() => expect(mocks.bld).toHaveBeenCalledWith("state", expect.any(String)));
    expect(await screen.findByText("Ghi nhớ và thực hiện")).toBeInTheDocument();
    expect(screen.getByText("3-Style BLD · Speffz")).toBeInTheDocument();
    expect(
      screen.queryByText("Đã xảy ra lỗi không mong muốn.")
    ).not.toBeInTheDocument();

    // Nhập bằng tô màu: thẻ ghi nhớ thay chỗ bảng tô, "Sửa khối" đưa bảng tô về.
    const solve = () => screen.getByRole("button", { name: /Tạo ghi nhớ 3-Style/ });
    expect(solve().closest(".hidden")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sửa khối" }));
    expect(solve().closest(".hidden")).toBeNull();
  }, 30_000);

  it("lets the user stop a solver that is still running", async () => {
    mocks.solve.mockReturnValue(new Promise(() => undefined));
    render(<Home />);
    goToInput();

    await waitFor(() => expect(screen.getByRole("button", { name: /Giải khối của tôi/ })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: /Giải khối của tôi/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Dừng" })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Dừng" }));

    expect(screen.getByText("Đã dừng bộ giải theo yêu cầu.")).toBeInTheDocument();
  });
});
