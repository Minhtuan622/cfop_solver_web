// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NotationQuiz } from "./NotationQuiz";

vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: (key: string) => key }),
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("NotationQuiz", () => {
  it("liệt kê lại các nước đã trả lời sai khi hết bài", () => {
    vi.useFakeTimers();
    const onFinish = vi.fn();
    render(<NotationQuiz best={0} onFinish={onFinish} />);
    fireEvent.click(screen.getByRole("button", { name: "learn.quiz.start" }));
    for (let question = 0; question < 10; question += 1) {
      fireEvent.click(screen.getAllByRole("button")[0]!);
      act(() => void vi.advanceTimersByTime(2200));
    }
    const score = onFinish.mock.calls[0]![0] as number;
    if (score < 10) expect(screen.getByText("learn.quiz.missed")).toBeTruthy();
    else expect(screen.queryByText("learn.quiz.missed")).toBeNull();
    expect(screen.queryAllByRole("listitem").length).toBeLessThanOrEqual(10 - score);
    expect(screen.queryAllByRole("listitem").length).toBeGreaterThanOrEqual(score < 10 ? 1 : 0);
  });
});
