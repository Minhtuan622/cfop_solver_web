// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
    cfopAccount: { me: { useQuery: () => ({ data: null, isLoading: false }) } },
    push: {
      config: { useQuery: () => ({ data: { enabled: false, publicKey: null }, isLoading: false }) },
      subscribe: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
      subscribeNative: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
      sync: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
      unsubscribe: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
      dailyStatus: { useQuery: () => ({ data: undefined }) },
      setDaily: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
    },
    useUtils: () => ({ push: { dailyStatus: { invalidate: vi.fn() } } }),
  },));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));;

import Settings from "./Settings";
import { ThemeProvider } from "@/contexts/ThemeContext";

function renderPage() {
  return render(
    <ThemeProvider>
      <Settings />
    </ThemeProvider>,
  );
}

describe("Settings page", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    window.history.pushState({}, "", "/");
  });

  it("chỉ mở một nhóm cài đặt mỗi lần và giữ đúng một tiêu đề chính", () => {
    renderPage();

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    expect(screen.getByRole("tab", { name: "Lời giải" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").getAttribute("aria-labelledby")).toBe("settings-tab-solver");
  });

  it("chuyển sang nhóm khác khi bấm vào một mục", () => {
    renderPage();

    fireEvent.click(screen.getByRole("tab", { name: "Bấm giờ" }));

    expect(screen.getByRole("tab", { name: "Bấm giờ" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").getAttribute("aria-labelledby")).toBe("settings-tab-timer");
    expect(screen.getByRole("switch", { name: /Âm quan sát/ })).toBeTruthy();
  });

  it("opens a different group from a direct link while already on Settings", () => {
    window.history.pushState({}, "", "/settings?group=appearance");
    renderPage();
    expect(screen.getByRole("tab", { name: "Giao diện" }).getAttribute("aria-selected")).toBe("true");
    act(() => window.history.pushState({}, "", "/settings?group=timer"));
    expect(screen.getByRole("tab", { name: "Bấm giờ" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("tab", { name: "Học tập" }));
    expect(new URLSearchParams(window.location.search).get("group")).toBe("study");
    act(() => window.history.pushState({}, "", "/settings?group=timer"));
    expect(screen.getByRole("tab", { name: "Bấm giờ" }).getAttribute("aria-selected")).toBe("true");
  });

  it("đưa nhóm giao diện ra khỏi nhóm học tập", () => {
    renderPage();

    fireEvent.click(screen.getByRole("tab", { name: "Giao diện" }));

    expect(screen.getByRole("button", { name: "Đổi ngôn ngữ" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Đổi giao diện/ })).toBeTruthy();
  });

  it("giữ nút khôi phục mặc định ở góc của cột nhóm", () => {
    renderPage();

    expect(screen.getByRole("button", { name: /Đặt lại cài đặt mặc định/ })).toBeTruthy();
  });
});
