// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
    useUtils: () => ({ cfopAccount: { me: { invalidate: vi.fn() } } }),
    alerts: {
      feed: { useQuery: () => ({ data: [], isLoading: false, isError: false }) },
      updatePrefs: { useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})) }) },
    },
    chat: {
      unreadCount: { useQuery: () => ({ data: undefined }) },
      conversations: { useQuery: () => ({ data: undefined, isPending: true }) },
    },
    notifications: {
      unreadCount: { useQuery: () => ({ data: undefined }) },
      list: { useQuery: () => ({ data: undefined, isLoading: false, isError: false }) },
      markRead: { useMutation: () => ({ mutate: vi.fn() }) },
    },
    push: { unsubscribe: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) } },
    cfopAccount: {
      me: { useQuery: () => ({ data: null }) },
      googleConfigured: { useQuery: () => ({ data: false }) },
      googleLogin: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      facebookConfigured: { useQuery: () => ({ data: false }) },
      facebookLogin: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      wca: {
        loginStatus: { useQuery: () => ({ data: { configured: false } }) },
        startLogin: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      },
      requestPasswordReset: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      register: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      login: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      logout: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
  },));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));;

import { AppNav } from "./AppNav";
import { ThemeProvider } from "@/contexts/ThemeContext";
import type { TabletNavPosition } from "@/lib/navLayout";

function renderNav(placement?: TabletNavPosition) {
  return render(
    <ThemeProvider>
      <AppNav placement={placement} />
    </ThemeProvider>
  );
}

describe("AppNav", () => {
  afterEach(() => {
    cleanup();
    window.history.pushState({}, "", "/");
  });

  it("navbar chứa mọi trang: các nhóm là menu, WCA cũng là menu, Cài đặt nằm trong menu tài khoản", () => {
    renderNav();

    for (const group of ["Giải Rubik", "Luyện tập", "Cạnh tranh", "Góc vui", "Cộng đồng", "WCA", "Thông tin"]) {
      expect(screen.getByRole("button", { name: group })).toBeTruthy();
    }
    expect(screen.queryByRole("link", { name: "Cài đặt" })).toBeNull();
    for (const hidden of ["Bấm giờ", "Kết quả", "Rubik ảo", "Thi đấu", "Xếp hạng", "Ủng hộ"]) {
      expect(screen.queryByRole("link", { name: hidden })).toBeNull();
    }
  });

  it.each([
    ["Giải Rubik", [["Lộ trình", "/learn"], ["Giải khối", "/learn/solve"], ["Ôn tập", "/learn/review"], ["Thư viện công thức", "/learn/catalog"]]],
    ["Luyện tập", [["Bấm giờ", "/timer"], ["Kết quả", "/history"], ["Rubik ảo", "/play"]]],
    ["Cạnh tranh", [["Hằng ngày", "/daily"], ["Thi đấu", "/rooms"], ["Xếp hạng", "/competition"]]],
    ["Góc vui", [["Tổng kết năm", "/recap"], ["Ghép tranh", "/mosaic"]]],
    ["Cộng đồng", [["Bảng tin", "/community"], ["Khám phá", "/community/explore"], ["Bạn bè", "/community/friends"], ["Nhóm", "/community/groups"], ["Tin nhắn", "/community/messages"], ["Đã lưu", "/community/saved"], ["Tuỳ chỉnh bố cục", "/community?layout=1"]]],
    ["WCA", [["Lịch giải", "/wca"], ["Bảng xếp hạng", "/wca?tab=rankings"], ["Luật & đội ngũ", "/wca?tab=community"]]],
    ["Thông tin", [["Về chúng tôi", "/about"], ["Ủng hộ", "/donate"], ["Hướng dẫn sử dụng", "/guide"]]],
  ] as const)("nhóm %s mở ra đúng các trang", async (group, routes) => {
    const user = userEvent.setup();
    renderNav();

    await user.click(screen.getByRole("button", { name: group }));

    for (const [name, href] of routes) {
      expect(screen.getByRole("menuitem", { name }).getAttribute("href")).toBe(href);
    }
  });

  it("thanh điều hướng phẳng: nền đặc, không blur, không gradient", () => {
    const { container } = renderNav();
    const bar = container.querySelector("header");

    expect(bar).not.toBeNull();
    expect(bar?.classList.contains("bg-canvas")).toBe(true);
    expect(bar?.className).not.toMatch(/backdrop-|shadow|border|gradient|from-/);
  });

  it("đánh dấu trang đang mở trong menu bằng aria-current", async () => {
    window.history.pushState({}, "", "/learn/review");
    const user = userEvent.setup();
    renderNav();

    await user.click(screen.getByRole("button", { name: "Giải Rubik" }));
    expect(screen.getByRole("menuitem", { name: "Ôn tập" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("menuitem", { name: "Giải khối" }).getAttribute("aria-current")).toBeNull();
  });

  it.each(["top", "bottom", "left", "right"] as const)("máy tính bảng: thanh đặt ở %s", placement => {
    const { container } = renderNav(placement);
    expect(container.querySelector(`[data-app-nav="${placement}"]`)).not.toBeNull();
    expect(screen.getByRole("button", { name: /Luyện tập/ })).toBeTruthy();
  });

  it("thanh dọc có Trang chủ và mọi nhóm", () => {
    renderNav("left");
    expect(screen.getByRole("link", { name: "Trang chủ" }).getAttribute("href")).toBe("/");
    for (const group of [/Giải Rubik/, /Luyện tập/, /Cạnh tranh/, /Góc vui/, /Thông tin/]) {
      expect(screen.getByRole("button", { name: group })).toBeTruthy();
    }
  });

  it("gộp ngôn ngữ, giao diện và tài khoản vào một menu", async () => {
    const user = userEvent.setup();
    renderNav();

    expect(screen.getByRole("button", { name: "Tài khoản và tùy chọn" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Đổi ngôn ngữ" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Đổi giao diện/ })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Tài khoản và tùy chọn" }));

    expect(screen.getByText("Bạn chưa đăng nhập")).toBeTruthy();
    expect(screen.getByText("Đăng nhập để đồng bộ và thi đấu")).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Đăng nhập" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Đăng ký" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Cài đặt" }).getAttribute("href")).toBe("/settings");
    expect(screen.getByRole("menuitemradio", { name: "Tiếng Việt" })).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: "English" })).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: "Sáng" })).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: "Tối" })).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: "Hệ thống" })).toBeTruthy();
  });

  it("đổi ngôn ngữ hoặc giao diện trong menu tài khoản thì menu không đóng", async () => {
    const user = userEvent.setup();
    renderNav();
    await user.click(screen.getByRole("button", { name: "Tài khoản và tùy chọn" }));

    await user.click(screen.getByRole("menuitemradio", { name: "Tối" }));
    expect(screen.getByRole("menu")).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: "Tối" }).getAttribute("aria-checked")).toBe("true");

    await user.click(screen.getByRole("menuitemradio", { name: "English" }));
    expect(screen.getByRole("menu")).toBeTruthy();
  });
});
