// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { invertAlgorithm } from "@/lib/fastCube";
import { readFmcAttempt, readFmcMo3 } from "../lib/fmc";
import { FmcPanel } from "./FmcPanel";

vi.mock("@/components/common/Cube3DGuide", () => ({ Cube3DGuide: () => <div data-testid="cube3d" /> }));
vi.mock("sonner", () => ({ toast: { warning: vi.fn(), error: vi.fn(), success: vi.fn() } }));

const SCRAMBLE = "R' U' F R U R' U' F2 D L2 B2 R' U' F";
const ANSWER = invertAlgorithm(SCRAMBLE);

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function setup(options: { entries?: never[] } = {}) {
  const onSubmit = vi.fn();
  const onNextScramble = vi.fn();
  const view = render(<FmcPanel scramble={SCRAMBLE} loading={false} entries={options.entries ?? []} onSubmit={onSubmit} onNextScramble={onNextScramble} />);
  return { onSubmit, onNextScramble, ...view };
}
const start = () => fireEvent.click(screen.getByRole("button", { name: /Bắt đầu lượt FMC|Start FMC attempt/ }));
const type = (value: string) => fireEvent.change(document.getElementById("fmc-notes")!, { target: { value } });

describe("FmcPanel", () => {
  it("bắt đầu lượt, hiện scramble, đồng hồ 60 phút và lưu bài vào localStorage", () => {
    setup();
    start();
    expect(screen.getByTestId("fmc-scramble")).toHaveTextContent(SCRAMBLE);
    expect(screen.getByRole("timer")).toHaveTextContent("60:00");
    type("EO: F R");
    expect(readFmcAttempt()?.notes).toBe("EO: F R");
  });

  it("mở lại tab vẫn còn bài đang làm và giờ chạy theo đồng hồ thật", () => {
    const first = setup();
    start();
    type("skeleton: R U");
    first.unmount();
    vi.setSystemTime(Date.now() + 10 * 60 * 1000);
    setup();
    expect(document.getElementById("fmc-notes")).toHaveValue("skeleton: R U");
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.getByRole("timer")).toHaveTextContent("49:5");
  });

  it("hết giờ thì khoá ghi chú; còn dưới 5 phút thì cảnh báo", () => {
    setup();
    start();
    act(() => { vi.setSystemTime(Date.now() + 56 * 60 * 1000); vi.advanceTimersByTime(1000); });
    expect(screen.getByText(/Còn dưới 5 phút|Under 5 minutes/)).toBeInTheDocument();
    act(() => { vi.setSystemTime(Date.now() + 5 * 60 * 1000); vi.advanceTimersByTime(1000); });
    expect(screen.getByText(/Hết giờ|Time is up/)).toBeInTheDocument();
    expect(document.getElementById("fmc-notes")).toHaveAttribute("readonly");
  });

  it("nộp lời giải đúng: ghép NISS, trả số nước và lưu callback", () => {
    const { onSubmit } = setup();
    start();
    const moves = ANSWER.split(" ");
    const head = moves.slice(0, 6).join(" ");
    const tail = moves.slice(6).join(" ");
    type(`skeleton: ${head}\ninsertion: (${invertAlgorithm(tail)})`);
    expect(screen.getByTestId("fmc-final")).toHaveTextContent(ANSWER);
    expect(screen.getByText(/Khối đã giải|Cube is solved/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Nộp lời giải|Submit solution/ }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ moves: moves.length, solution: ANSWER, scramble: SCRAMBLE }));
    expect(readFmcAttempt()).toBeNull();
    expect(screen.getByText(/Hợp lệ|Valid/)).toBeInTheDocument();
  });

  it("lời giải sai thành DNF; ghi chú lỗi chặn việc nộp", () => {
    const { onSubmit } = setup();
    start();
    type("R U");
    fireEvent.click(screen.getByRole("button", { name: /Nộp lời giải|Submit solution/ }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ moves: null }));
  });

  it("nước lạ hiện lỗi và khoá nút nộp", () => {
    const { onSubmit } = setup();
    start();
    type("R Q");
    expect(screen.getByRole("alert")).toHaveTextContent("Q");
    const button = screen.getByRole("button", { name: /Nộp lời giải|Submit solution/ });
    expect(button).toBeDisabled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("Mo3: ba lượt cho ra trung bình và nhớ tiến độ", () => {
    const { onSubmit } = setup();
    fireEvent.click(screen.getByLabelText(/Mo3/));
    for (let index = 0; index < 3; index += 1) {
      if (index > 0) fireEvent.click(screen.getByRole("button", { name: /Lượt tiếp theo|Next attempt/ }));
      start();
      type(ANSWER);
      fireEvent.click(screen.getByRole("button", { name: /Nộp lời giải|Submit solution/ }));
    }
    expect(onSubmit).toHaveBeenCalledTimes(3);
    expect(readFmcMo3().results).toHaveLength(3);
    expect(screen.getAllByText(/Mo3: /).length).toBeGreaterThan(0);
  });

  it("không kết thúc lượt hoặc ghi Mo3 nếu lưu lịch sử thất bại", () => {
    const { onSubmit } = setup();
    onSubmit.mockReturnValueOnce(false);
    fireEvent.click(screen.getByLabelText(/Mo3/));
    start();
    type(ANSWER);
    const submit = () => fireEvent.click(screen.getByRole("button", { name: /Nộp lời giải|Submit solution/ }));
    submit();
    expect(readFmcAttempt()?.notes).toBe(ANSWER);
    expect(readFmcMo3().results).toEqual([]);
    submit();
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(readFmcAttempt()).toBeNull();
    expect(readFmcMo3().results).toHaveLength(1);
  });

  it("Mo3: bỏ ngang một lượt thì lượt đó tính DNF", () => {
    setup();
    fireEvent.click(screen.getByLabelText(/Mo3/));
    start();
    type("R U");
    fireEvent.click(screen.getByRole("button", { name: /Bỏ lượt|Abandon/ }));
    // Hỏi lại bằng hộp thoại của web, có nhắc DNF, rồi mới tính.
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/DNF|timer\.fmc\.confirmAbandonMo3/);
    expect(readFmcMo3().results).toEqual([]);
    fireEvent.click(within(dialog).getByRole("button", { name: /Bỏ lượt|Abandon|timer\.fmc\.abandon/ }));
    expect(readFmcMo3().results).toEqual([null]);
  });

  it("lời giải máy của lượt trước không hiện sang lượt sau", async () => {
    let finish: ((value: { solution: string }) => void) | null = null;
    vi.doMock("@/features/puzzle-solver/lib/puzzleSolve", () => ({
      solveOtherPuzzle: () => new Promise(resolve => (finish = resolve)),
    }));
    setup();
    start();
    type(ANSWER);
    fireEvent.click(screen.getByRole("button", { name: /Nộp lời giải|Submit solution/ }));
    fireEvent.click(screen.getByRole("button", { name: /máy|machine/i }));
    fireEvent.click(screen.getByRole("button", { name: /Lượt tiếp theo|Next attempt/ }));
    start();
    type(ANSWER);
    fireEvent.click(screen.getByRole("button", { name: /Nộp lời giải|Submit solution/ }));
    await act(async () => {
      await vi.waitFor(() => expect(finish).not.toBeNull());
      finish!({ solution: "D2 F2 L2" });
      await Promise.resolve();
    });
    expect(screen.queryByText("D2 F2 L2")).not.toBeInTheDocument();
    vi.doUnmock("@/features/puzzle-solver/lib/puzzleSolve");
  });
});
