// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextIntervalLabel, restoreGrade, useStudyShortcuts, type StudyShortcutOptions } from "./gradeSupport";

afterEach(cleanup);

const t = (key: string, values?: Record<string, string | number>) => (values ? `${key}:${values.days}` : key);

describe("nhãn khoảng ôn", () => {
  it("ghi đúng hạn kế tiếp cho từng mức", () => {
    expect(nextIntervalLabel(t, 0, "again")).toBe("study.next.now");
    expect(nextIntervalLabel(t, 0, "good")).toBe("study.next.tomorrow");
    expect(nextIntervalLabel(t, 0, "easy")).toBe("study.next.days:3");
    expect(nextIntervalLabel(t, 4, "good")).toBe("study.next.days:10");
  });
});

describe("hoàn tác chấm", () => {
  const record = { key: "pll:Aa", family: "pll", intervalDays: 3 } as never;
  it("trả lại bản ghi cũ, hoặc xoá nếu trước đó chưa có", () => {
    const state = { dailyGoal: 12, records: { "pll:Aa": { intervalDays: 9 } as never } };
    expect(restoreGrade(state, "pll:Aa", record).records["pll:Aa"]).toBe(record);
    expect(restoreGrade(state, "pll:Aa", undefined).records).toEqual({});
    expect(state.records["pll:Aa"]).toBeDefined();
  });
});

function Harness(props: StudyShortcutOptions) {
  useStudyShortcuts(props);
  return <input aria-label="ô nhập" />;
}

describe("phím tắt khi ôn", () => {
  const options = (canGrade: boolean) => ({
    canGrade,
    onGrade: vi.fn(),
    onToggleAlgorithm: vi.fn(),
    onChooseNext: vi.fn(),
  });

  it("1–4 chỉ chấm khi đã bấm giờ xong; H và N luôn dùng được", () => {
    const idle = options(false);
    const view = render(<Harness {...idle} />);
    fireEvent.keyDown(window, { code: "Digit3" });
    fireEvent.keyDown(window, { code: "KeyH" });
    fireEvent.keyDown(window, { code: "KeyN" });
    expect(idle.onGrade).not.toHaveBeenCalled();
    expect(idle.onToggleAlgorithm).toHaveBeenCalledTimes(1);
    expect(idle.onChooseNext).toHaveBeenCalledTimes(1);

    const ready = options(true);
    view.rerender(<Harness {...ready} />);
    fireEvent.keyDown(window, { code: "Digit1" });
    fireEvent.keyDown(window, { code: "Numpad4" });
    expect(ready.onGrade.mock.calls).toEqual([["again"], ["easy"]]);
  });

  it("bỏ qua khi đang gõ chữ hoặc giữ phím điều khiển", () => {
    const ready = options(true);
    const view = render(<Harness {...ready} />);
    fireEvent.keyDown(view.getByLabelText("ô nhập"), { code: "Digit2" });
    fireEvent.keyDown(window, { code: "KeyH", ctrlKey: true });
    expect(ready.onGrade).not.toHaveBeenCalled();
    expect(ready.onToggleAlgorithm).not.toHaveBeenCalled();
  });
});
