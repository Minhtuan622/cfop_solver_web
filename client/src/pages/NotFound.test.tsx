// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import NotFound from "./NotFound";

afterEach(cleanup);

describe("trang không tìm thấy", () => {
  it("tiêu đề nói rõ sự cố, số 404 chỉ để trang trí và có đường về trang chủ", () => {
    render(<NotFound />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Không tìm thấy trang");
    expect(screen.queryByRole("heading", { name: "404" })).toBeNull();
    expect(screen.getByRole("link", { name: "Về trang chủ" }).getAttribute("href")).toBe("/");
  });
});
