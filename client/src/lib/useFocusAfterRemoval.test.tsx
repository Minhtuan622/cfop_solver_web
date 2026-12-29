// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useFocusAfterRemoval } from "./useFocusAfterRemoval";

function List({ ids }: { ids: number[] }) {
  const list = useFocusAfterRemoval(ids);
  return (
    <div {...list} data-testid="list">
      {ids.map(id => (
        <article key={id} data-focus-id={id} tabIndex={-1} aria-label={`mục ${id}`}>
          <button type="button">Xử lý {id}</button>
        </article>
      ))}
    </div>
  );
}

afterEach(cleanup);

describe("focus sau khi một mục rời danh sách", () => {
  it("tới mục kế, rồi mục còn lại, cuối cùng là khung danh sách trống", () => {
    const view = render(<List ids={[1, 2, 3]} />);
    screen.getByRole("button", { name: "Xử lý 2" }).focus();
    view.rerender(<List ids={[1, 3]} />);
    expect(document.activeElement).toBe(screen.getByRole("article", { name: "mục 3" }));
    screen.getByRole("button", { name: "Xử lý 3" }).focus();
    view.rerender(<List ids={[1]} />);
    expect(document.activeElement).toBe(screen.getByRole("article", { name: "mục 1" }));
    screen.getByRole("button", { name: "Xử lý 1" }).focus();
    view.rerender(<List ids={[]} />);
    expect(document.activeElement).toBe(screen.getByTestId("list"));
  });

  it("danh sách tự đổi khi chưa ai chạm vào thì không giật focus", () => {
    const view = render(<List ids={[1, 2]} />);
    view.rerender(<List ids={[2]} />);
    expect(document.activeElement).toBe(document.body);
  });
});
