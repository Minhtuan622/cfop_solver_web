import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { KEYHOLE_EXERCISE_HREF } from "../lib/keyholeRoute";
import { LESSONS } from "../lib/curriculum";
import { LessonBody } from "./LessonBody";
import { KeyholeExercisePage } from "./KeyholeExercisePage";

afterEach(() => { cleanup(); window.history.replaceState({}, "", "/"); });

describe("Keyhole lesson entry and replay", () => {
  it("opens a direct concrete exercise from the existing s6-slots lesson", () => {
    const lesson = LESSONS.find(item => item.id === "s6-slots")!;
    render(<LessonBody lesson={lesson} done={false} hasNext quizBest={0} onToggle={() => {}} onQuizFinish={() => {}} />);
    expect(screen.getByRole("link", { name: "Mở bài tập Keyhole" })).toHaveAttribute("href", KEYHOLE_EXERCISE_HREF);
  });

  it("replays real checkpoints, restores previous and resets without marking progress", () => {
    const before = JSON.stringify(localStorage);
    const draft = JSON.stringify(sessionStorage);
    render(<KeyholeExercisePage />);
    expect(screen.getByRole("heading", { name: "Bài tập Keyhole F2L" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Về lộ trình học" })).toHaveAttribute("href", "/learn");
    const controls = within(screen.getByRole("group", { name: "Mô phỏng Keyhole" }));
    const moves = within(screen.getByRole("group", { name: "Các nước Keyhole" }));
    expect(screen.getByRole("table", { name: "Trạng thái thực tế của từng slot" })).toHaveStyle("table-layout: fixed");
    const table = within(screen.getByRole("table", { name: "Trạng thái thực tế của từng slot" }));
    const front = () => table.getByRole("row", { name: /^FR / });
    expect(screen.getByRole("status")).toHaveTextContent("Nước 0 / 5");
    expect(controls.getByRole("button", { name: "Trước" })).toBeDisabled();
    expect(front()).toHaveTextContent("FRĐúngChưa đúng");

    fireEvent.click(controls.getByRole("button", { name: "Tiếp" }));
    expect(screen.getByRole("status")).toHaveTextContent("Nước 1 / 5");
    expect(screen.getByText("Đang lệch", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("DBR", { exact: true })).toBeInTheDocument();
    fireEvent.click(moves.getByRole("button", { name: "R'" }));
    expect(screen.getByRole("status")).toHaveTextContent("Nước 4 / 5");
    expect(front()).toHaveTextContent("FRChưa đúngĐúng");
    fireEvent.click(controls.getByRole("button", { name: "Tiếp" }));
    expect(screen.getByRole("status")).toHaveTextContent("Nước 5 / 5");
    expect(front()).toHaveTextContent("FRĐúngĐúng");
    expect(table.getByRole("row", { name: /^FL / })).toHaveTextContent("FLChưa đúngChưa đúng");
    expect(screen.getByText(/chưa giải xong cả khối/)).toBeInTheDocument();
    expect(controls.getByRole("button", { name: "Tiếp" })).toBeDisabled();

    fireEvent.click(controls.getByRole("button", { name: "Trước" }));
    expect(front()).toHaveTextContent("FRChưa đúngĐúng");
    fireEvent.click(controls.getByRole("button", { name: "Làm lại" }));
    expect(screen.getByRole("status")).toHaveTextContent("Nước 0 / 5");
    expect(JSON.stringify(localStorage)).toBe(before);
    expect(JSON.stringify(sessionStorage)).toBe(draft);
  });
  it("selects the pseudo variant, shows both restored front slots, and resets on switching", () => {
    window.history.replaceState({}, "", "/learn/keyhole?example=pseudo");
    render(<KeyholeExercisePage />);
    expect(screen.getByRole("heading", { name: "Bài tập Pseudo F2L: hai slot" })).toBeInTheDocument();
    const moves = within(screen.getByRole("group", { name: "Các nước Pseudo F2L" }));
    fireEvent.click(moves.getByRole("button", { name: "R'" }));
    expect(screen.getByRole("status")).toHaveTextContent("Nước 4 / 5");
    expect(screen.getByText("Góc đích DFL đang ở").nextElementSibling).toHaveTextContent("DRF");
    fireEvent.click(within(screen.getByRole("group", { name: "Mô phỏng Pseudo F2L" })).getByRole("button", { name: "Tiếp" }));
    const table = within(screen.getByRole("table", { name: "Trạng thái thực tế của từng slot" }));
    expect(table.getByRole("row", { name: /^FR / })).toHaveTextContent("FRĐúngĐúng");
    expect(table.getByRole("row", { name: /^FL / })).toHaveTextContent("FLĐúngĐúng");
    expect(screen.getByText("Đã hoàn thành cả bốn slot F2L; tầng cuối vẫn chưa giải.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "Mở bài tập Keyhole" }));
    expect(screen.getByRole("heading", { name: "Bài tập Keyhole F2L" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Nước 0 / 5");
  });

});
