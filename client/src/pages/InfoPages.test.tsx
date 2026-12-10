// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import About from "./About";
import Donate from "./Donate";
import Guide from "./Guide";
import Privacy from "./Privacy";

function renderPage(page: React.ReactNode) {
  return render(<LanguageProvider>{page}</LanguageProvider>);
}

afterEach(cleanup);

describe("trang thông tin", () => {
  it("Về chúng tôi: tiêu đề, nút hành động và bốn tính năng dẫn vào đúng trang", () => {
    renderPage(<About />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Rubik");
    expect(screen.getByRole("link", { name: /Thử giải khối/ }).getAttribute("href")).toBe("/learn");
    const features = screen.getByRole("region", { name: "Bạn có thể làm gì" });
    const hrefs = within(features).getAllByRole("link").map(link => link.getAttribute("href"));
    expect(hrefs).toEqual(["/learn/solve", "/timer", "/learn/review", "/rooms"]);
    expect(screen.getAllByRole("link", { name: /Mở trên GitHub/ })).toHaveLength(2);
  });

  it("Hướng dẫn: mục lục có bốn nhóm và mọi ô dẫn tới trang, trừ Tài khoản", () => {
    renderPage(<Guide />);
    const toc = screen.getByRole("navigation", { name: "Mục lục" });
    expect(within(toc).getAllByRole("link")).toHaveLength(4);
    const tiles = screen.getAllByRole("region").flatMap(region => within(region).queryAllByRole("link"));
    expect(tiles.map(link => link.getAttribute("href"))).toEqual([
      "/learn/solve", "/learn/review", "/play", "/timer", "/history", "/rooms", "/competition", "/wca", "/settings",
    ]);
    const account = screen.getByRole("heading", { name: "Tài khoản và đồng bộ" });
    expect(account.closest("a")).toBeNull();
  });

  it("Ủng hộ: có mã QR ngân hàng kèm số tài khoản và bốn cách ủng hộ miễn phí đều bấm được", () => {
    renderPage(<Donate />);
    expect(screen.getByRole("img", { name: /Mã QR ủng hộ/ }).getAttribute("src")).toBe("/donate/bank.png");
    expect(screen.getByText("1903 4880 7190 11")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Tặng một sao/ }).getAttribute("href")).toContain("github.com");
    expect(screen.getByRole("button", { name: /Chia sẻ/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Báo lỗi, góp ý/ }).getAttribute("href")).toBe("/report-bug");
    expect(screen.getByRole("link", { name: /Đóng góp/ }).getAttribute("href")).toContain("/pulls");
  });

  it("Quyền riêng tư: đủ các mục và hướng dẫn xóa tài khoản", () => {
    renderPage(<Privacy />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("quyền riêng tư");
    for (const name of ["Dữ liệu chỉ nằm trên thiết bị", "Xóa dữ liệu và tài khoản", "Liên hệ"]) {
      expect(screen.getByText(name)).toBeTruthy();
    }
  });
});
