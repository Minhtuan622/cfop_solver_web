// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import ReportBug from "./ReportBug";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);

afterEach(cleanup);

describe("trang báo lỗi", () => {
  it("nút gửi chỉ bật khi đủ thông tin, rồi mở issue GitHub đã điền sẵn", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<LanguageProvider><ReportBug /></LanguageProvider>);
    const send = screen.getByRole("button", { name: /Gửi báo lỗi/ }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Tóm tắt/), { target: { value: "Timer không dừng" } });
    fireEvent.change(screen.getByLabelText(/Các bước để gặp lỗi/), { target: { value: "Giữ phím cách rồi thả ra" } });
    expect(send.disabled).toBe(false);
    fireEvent.click(send);
    const url = String(open.mock.calls[0]?.[0]);
    expect(url).toContain("/issues/new?");
    expect(decodeURIComponent(url.replace(/\+/g, " "))).toContain("Timer không dừng");
    open.mockRestore();
  });
});
