// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

  it("mỗi hướng dẫn thực hành có liên kết mở đúng công cụ", () => {
    renderAt("/guide/practice");
    const hrefs = Object.fromEntries(screen.getAllByRole("link").map(link => [link.textContent, link.getAttribute("href")]));
    expect(hrefs).toEqual({
      "Mở Bấm giờ": "/timer",
      "Xem Kết quả": "/history",
      "Luyện cùng Coach": "/coach",
      "Mở Phân tích video": "/video",
    });
  });

  it("người mới được chỉ tới Lộ trình trước trang Giải khối", () => {
    renderAt("/guide/learn");
    expect(screen.getAllByRole("link").slice(0, 2).map(link => link.getAttribute("href"))).toEqual(["/learn", "/learn/solve"]);
  });

  it("câu hỏi đang mở vẫn mở khi quay lại trang", () => {
    const first = renderAt("/guide/faq");
    const question = first.container.querySelector<HTMLDetailsElement>('[id="guide-faq.delete"]')!;
    expect(question.open).toBe(false);
    question.open = true;
    fireEvent(question, new Event("toggle"));
    first.unmount();
    const again = renderAt("/guide/faq");
    expect(again.container.querySelector<HTMLDetailsElement>('[id="guide-faq.delete"]')!.open).toBe(true);
    expect(again.container.querySelector<HTMLDetailsElement>('[id="guide-faq.free"]')!.open).toBe(false);
  });
});
