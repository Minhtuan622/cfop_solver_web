import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PracticeCalendarTile } from "./PracticeCalendarTile";

afterEach(cleanup);

describe("lịch luyện tập", () => {
  it("chạm vào ô thì hiện ngày đó giải bao nhiêu lượt, chạm lại thì ẩn", () => {
    const now = new Date();
    const noon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).getTime();
    const { container } = render(<PracticeCalendarTile createdAt={[noon, noon + 1000, noon + 2000]} />);
    const label = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}: 3 lượt`;
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const cell = container.querySelector(`[data-day="${key}"]`) as HTMLElement;
    fireEvent.click(cell);
    expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    fireEvent.click(cell);
    expect(screen.getByText("Chạm vào ô để xem ngày đó")).toBeInTheDocument();
  });

  it("bấm Xem các lượt thì báo ngày đó ra ngoài", () => {
    const now = new Date();
    const noon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).getTime();
    const picked: string[] = [];
    const { container } = render(<PracticeCalendarTile createdAt={[noon]} onShowDay={key => picked.push(key)} />);
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    fireEvent.click(container.querySelector(`[data-day="${key}"]`) as HTMLElement);
    fireEvent.click(screen.getByRole("button", { name: "Xem các lượt" }));
    expect(picked).toEqual([key]);
  });

  it("ghi ngày giải nhiều lượt nhất cạnh tổng số", () => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).getTime();
    const yesterday = today - 86_400_000;
    render(<PracticeCalendarTile createdAt={[today, yesterday, yesterday + 1000, yesterday + 2000]} />);
    const date = new Date(yesterday);
    const label = `nhiều nhất 3 lượt ngày ${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
    expect(screen.getByText(label, { exact: false })).toBeInTheDocument();
  });
});
