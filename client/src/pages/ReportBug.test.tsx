// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import ReportBug from "./ReportBug";

const state = vi.hoisted(() => ({ email: false, mutate: vi.fn() }));

vi.mock("@/lib/trpc", async () =>
  (await import("@/test/trpcMock")).trpcModule({
    feedback: {
      bugReportStatus: { useQuery: () => ({ data: { email: state.email } }) },
      reportBug: { useMutation: () => ({ mutate: state.mutate, isPending: false }) },
    },
  })
);
vi.mock("@tanstack/react-query", async importOriginal =>
  (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>())
);

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/report-bug");
  state.email = false;
  state.mutate.mockReset();
});
afterEach(cleanup);

function fill() {
  fireEvent.change(screen.getByLabelText(/Tóm tắt/), { target: { value: "Timer không dừng" } });
  fireEvent.change(screen.getByLabelText(/Các bước để gặp lỗi/), { target: { value: "Giữ phím cách rồi thả ra" } });
}

describe("trang báo lỗi", () => {
  it("gửi thẳng qua email khi máy chủ đã bật, GitHub là nút phụ", () => {
    state.email = true;
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<LanguageProvider><ReportBug /></LanguageProvider>);
    const send = screen.getByRole("button", { name: "Gửi báo lỗi" }) as HTMLButtonElement;
    expect(send.disabled).toBe(false);
    fill();
    fireEvent.change(screen.getByLabelText(/Email để mình phản hồi/), { target: { value: "cuber@example.test" } });
    fireEvent.click(send);
    expect(state.mutate).toHaveBeenCalledWith(expect.objectContaining({ title: "Timer không dừng", contact: "cuber@example.test", category: "other", environment: null }));
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Gửi trên GitHub" }));
    expect(String(open.mock.calls[0]?.[0])).toContain("/issues/new?");
    open.mockRestore();
  });

  it("chưa bật email thì nút chính mở issue GitHub đã điền sẵn", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<LanguageProvider><ReportBug /></LanguageProvider>);
    const send = screen.getByRole("button", { name: /Gửi báo lỗi/ }) as HTMLButtonElement;
    fill();
    fireEvent.click(send);
    const url = String(open.mock.calls[0]?.[0]);
    expect(url).toContain("/issues/new?");
    expect(decodeURIComponent(url.replace(/\+/g, " "))).toContain("Timer không dừng");
    expect(state.mutate).not.toHaveBeenCalled();
    open.mockRestore();
  });

  it("opens a contextual report blank, with optional device info unchecked until chosen", () => {
    state.email = true;
    localStorage.setItem("cfop-language", "en");
    window.history.replaceState(null, "", "/report-bug?category=solver&error=do-not-copy&url=private");
    render(<LanguageProvider><ReportBug /></LanguageProvider>);
    expect(screen.getByRole("combobox").textContent).toContain("Solver");
    expect((screen.getByLabelText(/Summary/) as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText(/Steps to reproduce/) as HTMLTextAreaElement).value).toBe("");
    expect((screen.getByLabelText(/Email for a reply/) as HTMLInputElement).value).toBe("");
    const attachment = screen.getByRole("checkbox", { name: "Attach device info" });
    expect(attachment.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText(/issues are public if you post them/)).toBeTruthy();
    expect(state.mutate).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Summary/), { target: { value: "Test error" } });
    fireEvent.change(screen.getByLabelText(/Steps to reproduce/), { target: { value: "A generic repro step" } });
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    expect(state.mutate).toHaveBeenLastCalledWith({
      category: "solver", title: "Test error", steps: "A generic repro step", expected: "", contact: "", environment: null,
    });
    fireEvent.click(attachment);
    expect(attachment.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    expect(state.mutate).toHaveBeenLastCalledWith(expect.objectContaining({
      category: "solver", environment: expect.objectContaining({ page: "/learn/solve", language: "en" }),
    }));
    expect(JSON.stringify(state.mutate.mock.lastCall)).not.toContain("do-not-copy");
    expect(JSON.stringify(state.mutate.mock.lastCall)).not.toContain("url=private");
  });

  it("preselects Timer, ignores unknown category and does not include device info in GitHub draft by default", () => {
    window.history.replaceState(null, "", "/report-bug?category=timer");
    render(<LanguageProvider><ReportBug /></LanguageProvider>);
    expect(screen.getByRole("combobox").textContent).toContain("Bấm giờ và lịch sử");
    cleanup();
    window.history.replaceState(null, "", "/report-bug?category=unknown&error=private");
    render(<LanguageProvider><ReportBug /></LanguageProvider>);
    expect(screen.getByRole("combobox").textContent).toContain("Khác");
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    fill();
    fireEvent.click(screen.getByRole("button", { name: /Gửi báo lỗi trên GitHub/ }));
    const url = new URL(String(open.mock.calls[0]?.[0]));
    const body = url.searchParams.get("body")!;
    expect(body).not.toContain("Environment");
    expect(body).not.toContain("private");
    expect(url.searchParams.get("title")).toBe("[other] Timer không dừng");
    expect(state.mutate).not.toHaveBeenCalled();
    open.mockRestore();
  });

  it("bấm gửi khi tóm tắt quá ngắn thì báo lỗi ngay ô đó và không gửi", () => {
    state.email = true;
    render(<LanguageProvider><ReportBug /></LanguageProvider>);
    fireEvent.change(screen.getByLabelText(/Tóm tắt/), { target: { value: "test" } });
    fireEvent.change(screen.getByLabelText(/Các bước để gặp lỗi/), { target: { value: "Giữ phím cách rồi thả ra" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi báo lỗi" }));
    expect(state.mutate).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("Tóm tắt cần ít nhất 5 ký tự");
    expect(document.activeElement).toBe(screen.getByLabelText(/Tóm tắt/));
    fireEvent.change(screen.getByLabelText(/Tóm tắt/), { target: { value: "Timer không dừng" } });
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Gửi báo lỗi" }));
    expect(state.mutate).toHaveBeenCalledTimes(1);
  });

  it("nói rõ kênh gửi trước khi điền, và mở GitHub chưa phải là đã gửi", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<LanguageProvider><ReportBug /></LanguageProvider>);
    expect(screen.getByText(/báo lỗi đi qua GitHub: ai cũng đọc được/)).toBeTruthy();
    fill();
    fireEvent.click(screen.getByRole("button", { name: /Gửi báo lỗi/ }));
    expect(screen.getByText(/chưa được gửi cho tới khi/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Mở bản nháp/ }).getAttribute("href")).toContain("/issues/new?");
    expect(screen.queryByText("Đã nhận báo lỗi của bạn")).toBeNull();
    open.mockRestore();
  });

  it("chọn đính kèm thì thấy đúng những gì sẽ gửi, bỏ chọn là hết", () => {
    render(<LanguageProvider><ReportBug /></LanguageProvider>);
    expect(screen.queryByText("Sẽ gửi kèm")).toBeNull();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByText(navigator.userAgent.slice(0, 200))).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.queryByText("Sẽ gửi kèm")).toBeNull();
  });

  it("lỗi của ô nối với ô bằng aria-describedby", () => {
    render(<LanguageProvider><ReportBug /></LanguageProvider>);
    fireEvent.click(screen.getByRole("button", { name: /Gửi báo lỗi/ }));
    const title = screen.getByLabelText(/Tóm tắt/);
    expect(document.getElementById(title.getAttribute("aria-describedby")!)!.textContent).toContain("ít nhất 5 ký tự");
  });

  it("chép không được thì đưa sẵn chữ để chọn tay", async () => {
    render(<LanguageProvider><ReportBug /></LanguageProvider>);
    fill();
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) }, configurable: true });
    fireEvent.click(screen.getByRole("button", { name: "Sao chép nội dung" }));
    expect(((await screen.findByLabelText("Nội dung để chép tay")) as HTMLTextAreaElement).value).toContain("Timer không dừng");
  });
});
