// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import DataDeletion from "./DataDeletion";

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("trang xóa dữ liệu", () => {
  it("không có mã thì chỉ hướng dẫn, kèm đường tới Hồ sơ và Liên hệ", () => {
    render(<DataDeletion />);
    expect(screen.queryByRole("heading", { name: "Đã nhận yêu cầu xóa" })).toBeNull();
    expect(screen.getByRole("link", { name: "Mở Hồ sơ" }).getAttribute("href")).toBe("/profile");
    expect(screen.getByRole("link", { name: "Mở trang Liên hệ" }).getAttribute("href")).toBe("/contact");
  });

  it.each(["AbCd_1234-xY", "a".repeat(40)])("mã %s hiện nguyên vẹn và được phép ngắt dòng", code => {
    window.history.replaceState(null, "", `/data-deletion?code=${code}`);
    render(<DataDeletion />);
    const body = screen.getByText(text => text.includes(code));
    expect(body.className).toContain("wrap-anywhere");
  });
});
