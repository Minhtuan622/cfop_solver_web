// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";

const mocks = vi.hoisted(() => ({
  status: { data: { email: true } } as { data?: { email: boolean } },
  mutate: vi.fn(),
}));

vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
  feedback: {
    bugReportStatus: { useQuery: () => mocks.status },
    contact: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) },
  },
}));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));

import Contact from "./Contact";

function stubMatchMedia(matches: boolean) {
  window.matchMedia = ((query: string) => ({ matches, media: query, onchange: null, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false })) as typeof window.matchMedia;
}

beforeEach(() => {
  stubMatchMedia(false);
  mocks.status = { data: { email: true } };
  mocks.mutate.mockReset();
});
afterEach(cleanup);

const renderPage = () => render(<LanguageProvider><Contact /></LanguageProvider>);

describe("trang Liên hệ", () => {
  it("bấm gửi khi thiếu email thì báo lỗi ngay ô email, chưa gửi gì", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Liên hệ");
    fireEvent.click(screen.getByRole("button", { name: "Gửi tin nhắn" }));
    expect(screen.getByText("Email này chưa đúng, bạn xem lại giúp mình nhé.")).toBeTruthy();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it("đủ email và nội dung thì gửi, email được cắt khoảng trắng", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(/Email của bạn/), { target: { value: " lan@example.test " } });
    fireEvent.change(screen.getByLabelText(/Nội dung/), { target: { value: "Mình muốn xóa dữ liệu đồng bộ." } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi tin nhắn" }));
    expect(mocks.mutate).toHaveBeenCalledWith({ topic: "question", name: "", email: "lan@example.test", message: "Mình muốn xóa dữ liệu đồng bộ." });
  });

  it("máy chủ chưa bật email thì giải thích và chỉ có link GitHub, kèm lời nhắc issue là công khai", () => {
    mocks.status = { data: { email: false } };
    renderPage();
    expect(screen.queryByRole("button", { name: "Gửi tin nhắn" })).toBeNull();
    expect(screen.getByText(/issue ai cũng đọc được/)).toBeTruthy();
    const internal = screen.queryAllByRole("link").filter(link => link.getAttribute("href")?.startsWith("/"));
    expect(internal).toHaveLength(0);
  });
});
