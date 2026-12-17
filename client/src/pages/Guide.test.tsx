// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { LanguageProvider } from "@/contexts/LanguageContext";
import Guide from "./Guide";

function renderAt(path: string) {
  const { hook } = memoryLocation({ path });
  return render(
    <LanguageProvider>
      <Router hook={hook}>
        <Guide />
      </Router>
    </LanguageProvider>
  );
}

describe("hướng dẫn tách theo phần", () => {
  afterEach(cleanup);

  it("trang đầu chỉ liệt kê năm phần lớn (gồm câu hỏi thường gặp), mỗi phần dẫn tới trang riêng", () => {
    renderAt("/guide");
    const hrefs = Array.from(screen.getByRole("navigation", { name: "Mục lục" }).querySelectorAll("a")).map(link => link.getAttribute("href"));
    expect(hrefs).toEqual(["/guide/learn", "/guide/practice", "/guide/compete", "/guide/wca", "/guide/faq"]);
    expect(screen.queryByText(/Nhập scramble hoặc tô trạng thái sáu mặt/)).toBeNull();
  });

  it("trang một phần mở đủ hướng dẫn của phần đó, không có nút quay lại", () => {
    renderAt("/guide/practice");
    expect(screen.getByRole("heading", { level: 1, name: "Luyện tập" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Bấm giờ" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Kết quả" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Giải khối" })).toBeNull();
    expect(screen.queryByRole("link", { name: /Hướng dẫn/ })).toBeNull();
  });

  it("trang câu hỏi thường gặp mở đủ các câu hỏi", () => {
    renderAt("/guide/faq");
    expect(screen.getAllByRole("heading", { level: 2 }).length).toBe(9);
  });
});
