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
    expect(state.mutate).toHaveBeenCalledWith(expect.objectContaining({ title: "Timer không dừng", contact: "cuber@example.test", category: "other" }));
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
});
