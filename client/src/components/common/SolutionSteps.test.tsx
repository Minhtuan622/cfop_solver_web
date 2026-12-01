import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SolutionSteps } from "./SolutionSteps";

afterEach(cleanup);

describe("SolutionSteps", () => {
  it("hiện mỗi giai đoạn một mục riêng với tên và nước đi", () => {
    render(<SolutionSteps ariaLabel="Lời giải" text={"x' z' // inspection\nU' r' R2 // cross\nR' U' R // 1st pair"} />);
    const items = within(screen.getByRole("list", { name: "Lời giải" })).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]!.textContent).toContain("inspection");
    expect(items[0]!.textContent).toContain("x' z'");
    expect(items[1]!.textContent).toContain("cross");
    expect(items[1]!.textContent).toContain("U' r' R2");
    expect(items[1]!.textContent).not.toContain("//");
  });

  it("không có chú thích thì hiện nguyên văn một khối", () => {
    render(<SolutionSteps ariaLabel="Lời giải" text="R U R' U'" />);
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByText("R U R' U'")).toBeTruthy();
  });
});
