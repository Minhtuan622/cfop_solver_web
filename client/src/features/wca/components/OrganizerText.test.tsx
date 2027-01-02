import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { OrganizerText } from "./OrganizerText";

afterEach(cleanup);

describe("OrganizerText", () => {
  it("hiện tiêu đề, chữ đậm, danh sách và liên kết thay vì ký hiệu Markdown", () => {
    const { container } = render(
      <OrganizerText source={"# **Lệ phí**\n\n* Ngân hàng\n* [Lịch thi](https://example.com/a)\n\n------\n\n![sơ đồ](/rails/x.png)"} />,
    );
    expect(screen.getByRole("heading", { name: "Lệ phí" })).toBeInTheDocument();
    expect(container.querySelector("strong")).toHaveTextContent("Lệ phí");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Lịch thi" })).toHaveAttribute("href", "https://example.com/a");
    expect(screen.getByRole("link", { name: "Lịch thi" })).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("img", { name: "sơ đồ" })).toHaveAttribute("src", "https://www.worldcubeassociation.org/rails/x.png");
    expect(container.querySelector("hr")).not.toBeNull();
    expect(container.textContent).not.toMatch(/[#*]/);
  });

  it("không chạy HTML thô hay liên kết javascript", () => {
    const { container } = render(<OrganizerText source={'<img src=x onerror="alert(1)">\n\n<script>alert(1)</script>\n\n[bấm](javascript:alert(1))'} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("a")?.getAttribute("href") ?? "").not.toContain("javascript");
  });
});
