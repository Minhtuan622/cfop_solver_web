// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import About from "./About";
import Donate from "./Donate";
import Guide from "./Guide";
import Privacy from "./Privacy";
import Terms from "./Terms";

function renderPage(page: React.ReactNode) {
  return render(<LanguageProvider>{page}</LanguageProvider>);
}

function stubMatchMedia(matches: boolean) {
  window.matchMedia = ((query: string) => ({ matches, media: query, onchange: null, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false })) as typeof window.matchMedia;
}

// Mặc định là điện thoại/máy tính bảng; ca máy tính tự bật lại.
beforeEach(() => stubMatchMedia(false));
afterEach(cleanup);

describe("trang thông tin", () => {
  it("Về chúng tôi: tiêu đề, bốn tính năng chỉ để đọc, không có nút dẫn sang trang khác", () => {
    renderPage(<About />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Rubik");
    const features = screen.getByRole("region", { name: "Bạn có thể làm gì" });
    expect(within(features).queryAllByRole("link")).toHaveLength(0);
    const internal = screen.queryAllByRole("link").filter(link => link.getAttribute("href")?.startsWith("/"));
    expect(internal).toHaveLength(0);
    expect(screen.getAllByRole("link", { name: /Mở trên GitHub/ })).toHaveLength(2);
  });

  it("Hướng dẫn: trang đầu có năm nhóm, mỗi nhóm mở trang hướng dẫn riêng", () => {
    renderPage(<Guide />);
    const toc = screen.getByRole("navigation", { name: "Mục lục" });
    expect(within(toc).getAllByRole("link").map(link => link.getAttribute("href"))).toEqual([
      "/guide/learn", "/guide/practice", "/guide/compete", "/guide/wca", "/guide/faq",
    ]);
  });

  it("Ủng hộ: có mã QR ngân hàng kèm số tài khoản và bốn cách ủng hộ miễn phí đều bấm được", () => {
    renderPage(<Donate />);
    expect(screen.getByRole("img", { name: /Mã QR ủng hộ/ }).getAttribute("src")).toBe("/donate/bank.png");
    expect(screen.getByText("1903 4880 7190 11")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Tặng một sao/ }).getAttribute("href")).toContain("github.com");
    expect(screen.getByRole("button", { name: /Chia sẻ/ })).toBeTruthy();
    expect(screen.getAllByText(/Báo lỗi, góp ý/).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: /Báo lỗi, góp ý/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Đóng góp/ }).getAttribute("href")).toContain("/pulls");
  });

  it("Quyền riêng tư: đủ các mục và hướng dẫn xóa tài khoản", () => {
    renderPage(<Privacy />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("quyền riêng tư");
    for (const name of ["Dữ liệu chỉ nằm trên thiết bị", "Xóa dữ liệu và tài khoản", "Liên hệ"]) {
      expect(screen.getByText(name)).toBeTruthy();
    }
  });

  it("Quyền riêng tư trên máy tính: mục lục bên trái, chỉ hiện nội dung mục đang chọn", () => {
    stubMatchMedia(true);
    renderPage(<Privacy />);
    const toc = screen.getByRole("navigation");
    const first = within(toc).getByRole("button", { name: "Dữ liệu chỉ nằm trên thiết bị" });
    expect(first.getAttribute("aria-current")).toBe("true");
    expect(screen.getByRole("heading", { level: 2, name: "Dữ liệu chỉ nằm trên thiết bị" })).toBeTruthy();
    fireEvent.click(within(toc).getByRole("button", { name: "Xóa dữ liệu và tài khoản" }));
    expect(screen.getByRole("heading", { level: 2, name: "Xóa dữ liệu và tài khoản" })).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 2, name: "Dữ liệu chỉ nằm trên thiết bị" })).toBeNull();
  });

  it("Điều khoản: đủ các mục chính, không có nút dẫn sang trang khác trong app", () => {
    renderPage(<Terms />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Điều khoản sử dụng");
    for (const name of ["Tài khoản", "Chơi đẹp", "Dữ liệu WCA", "Giới hạn trách nhiệm", "Liên hệ"]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeTruthy();
    }
    const internal = screen.queryAllByRole("link").filter(link => link.getAttribute("href")?.startsWith("/"));
    expect(internal).toHaveLength(0);
  });

  it("Điều khoản trên máy tính: mục lục bên trái, mục Liên hệ chỉ sang trang Liên hệ bằng chữ, không có nút", () => {
    stubMatchMedia(true);
    renderPage(<Terms />);
    const toc = screen.getByRole("navigation");
    expect(within(toc).getByRole("button", { name: "Khi bạn dùng ứng dụng" }).getAttribute("aria-current")).toBe("true");
    fireEvent.click(within(toc).getByRole("button", { name: "Liên hệ" }));
    expect(screen.getByText(/trang Liên hệ trong mục Thông tin/)).toBeTruthy();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("Quyền riêng tư không còn bảo gửi yêu cầu dữ liệu lên GitHub công khai", () => {
    renderPage(<Privacy />);
    expect(screen.getByText(/trang Liên hệ trong mục Thông tin/)).toBeTruthy();
    expect(screen.queryAllByRole("link", { name: /GitHub/ })).toHaveLength(0);
  });
});
