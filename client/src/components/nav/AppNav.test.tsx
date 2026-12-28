// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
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
        myCompetitions: { useQuery: () => ({ data: { upcoming: [] } }) },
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
import { BottomTabBar } from "./BottomTabBar";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { NAV_STYLE_KEY, type TabletNavPosition } from "@/lib/navLayout";
import { NAV_CUSTOM_KEY } from "@/lib/navCustom";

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
    window.localStorage.removeItem(NAV_STYLE_KEY);
    window.localStorage.removeItem(NAV_CUSTOM_KEY);
    window.history.pushState({}, "", "/");
  });

  it("kiểu gọn gàng (mặc định): Bấm giờ là link thẳng, còn lại là menu, Cài đặt nằm trong menu tài khoản", () => {
    renderNav();

    expect(screen.getByRole("link", { name: "Bấm giờ" }).getAttribute("href")).toBe("/timer");
    for (const group of ["Giải Rubik", "Luyện tập", "Thi đấu", "Cộng đồng", "Góc vui"]) {
      expect(screen.getByRole("button", { name: group })).toBeTruthy();
    }
    expect(screen.queryByRole("button", { name: "Thông tin" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Cài đặt" })).toBeNull();
    for (const hidden of ["Kết quả", "Rubik ảo", "Xếp hạng", "Ủng hộ"]) {
      expect(screen.queryByRole("link", { name: hidden })).toBeNull();
    }
  });

  it.each([
    ["Giải Rubik", [["Lộ trình", "/learn"], ["Giải khối", "/learn/solve"], ["Ôn tập", "/learn/review"], ["Thư viện công thức", "/learn/catalog"]]],
    ["Luyện tập", [["Rubik Coach", "/coach"], ["Kết quả", "/history"], ["Rubik ảo", "/play"]]],
    ["Thi đấu", [["Hằng ngày", "/daily"], ["Phòng thi đấu", "/rooms"], ["Xếp hạng", "/competition"], ["Cubing Awards", "/awards"], ["Lịch giải", "/wca"], ["Bảng xếp hạng", "/wca?tab=rankings"], ["Luật & đội ngũ", "/wca?tab=community"]]],
    ["Góc vui", [["Tổng kết năm", "/recap"], ["Ghép tranh", "/mosaic"]]],
    ["Cộng đồng", [["Bảng tin", "/community"], ["Khám phá", "/community/explore"], ["Bạn bè", "/community/friends"], ["Nhóm", "/community/groups"], ["Tin nhắn", "/community/messages"], ["Đã lưu", "/community/saved"], ["Tuỳ chỉnh bố cục", "/community?layout=1"]]],
  ] as const)("nhóm %s mở ra đúng các trang", async (group, routes) => {
    const user = userEvent.setup();
    renderNav();

    await user.click(screen.getByRole("button", { name: group }));

    for (const [name, href] of routes) {
      expect(screen.getByRole("menuitem", { name }).getAttribute("href")).toBe(href);
    }
  });

  it("kiểu Bấm giờ ở giữa: nút Bấm giờ đứng giữa hai nhóm mỗi bên, công cụ nằm trong Khác", async () => {
    window.localStorage.setItem(NAV_STYLE_KEY, "center");
    const user = userEvent.setup();
    renderNav();

    const bar = screen.getByRole("navigation", { name: "Điều hướng chính" });
    const names = [...bar.querySelectorAll("a, button")].map(node => node.textContent?.trim());
    expect(names).toEqual(["Học", "Thi đấu", "Bấm giờ", "Cộng đồng", "Khác"]);
    await user.click(screen.getByRole("button", { name: "Khác" }));
    for (const [name, href] of [["Rubik Coach", "/coach"], ["Kết quả", "/history"], ["Rubik ảo", "/play"], ["Tổng kết năm", "/recap"]] as const) {
      expect(screen.getByRole("menuitem", { name }).getAttribute("href")).toBe(href);
    }
  });

  it("kiểu Cột bên trái: các mục xếp dọc, có Kết quả, WCA và Công cụ", () => {
    window.localStorage.setItem(NAV_STYLE_KEY, "side");
    renderNav("left");
    for (const [name, href] of [["Trang chủ", "/"], ["Bấm giờ", "/timer"], ["Kết quả", "/history"]] as const) {
      expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(href);
    }
    // Tên chính xác: chuông thông báo cũng có chữ WCA.
    for (const group of ["Học", "Thi đấu", "Cộng đồng", "WCA", "Công cụ", "Góc vui"]) {
      expect(screen.getByRole("button", { name: group })).toBeTruthy();
    }
  });

  it("ẩn menu và ghim trang theo lựa chọn của người dùng", () => {
    window.localStorage.setItem(NAV_CUSTOM_KEY, JSON.stringify({ hidden: ["fun", "community"], pinned: ["/history", "/play"], tabs: null }));
    renderNav();

    expect(screen.queryByRole("button", { name: "Góc vui" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Cộng đồng" })).toBeNull();
    expect(screen.getByRole("link", { name: "Kết quả" }).getAttribute("href")).toBe("/history");
    expect(screen.getByRole("link", { name: "Rubik ảo" }).getAttribute("href")).toBe("/play");
    expect(screen.getByRole("button", { name: "Tìm tính năng" })).toBeTruthy();
  });

  it("cột dọc: trang ghim dùng tên ngắn, chuông và tài khoản nằm ngoài phần cuộn", () => {
    window.localStorage.setItem(NAV_CUSTOM_KEY, JSON.stringify({ pinned: ["/learn/catalog", "/rooms"] }));
    const { container } = renderNav("left");

    const items = container.querySelector("[data-nav-items]") as HTMLElement;
    expect(within(items).getByRole("link", { name: "Công thức" }).getAttribute("href")).toBe("/learn/catalog");
    expect(within(items).getByRole("link", { name: "Phòng đấu" }).getAttribute("href")).toBe("/rooms");
    expect(within(items).queryByRole("button", { name: "Tài khoản và tùy chọn" })).toBeNull();
    expect(screen.getByRole("button", { name: "Tài khoản và tùy chọn" })).toBeTruthy();
  });

  it("điện thoại: thanh dưới theo đúng mục và thứ tự đã chọn", () => {
    window.history.pushState({}, "", "/learn/solve");
    window.localStorage.setItem(NAV_CUSTOM_KEY, JSON.stringify({ tabs: ["/daily", "/learn/solve", "/learn"] }));
    render(<ThemeProvider><BottomTabBar /></ThemeProvider>);

    const bar = screen.getByRole("navigation", { name: "Điều hướng chính" });
    expect([...bar.querySelectorAll("a, button")].map(node => node.textContent?.trim())).toEqual(["Hằng ngày", "Giải khối", "Học", "Thêm"]);
    // Chỉ tab trùng đúng trang sáng, tab Học phủ cả nhóm thì không.
    expect(within(bar).getByRole("link", { name: "Giải khối" }).getAttribute("aria-current")).toBe("page");
    expect(within(bar).getByRole("link", { name: "Học" }).getAttribute("aria-current")).toBeNull();
  });

  it.each(["top", "bottom", "left", "right"] as const)("global search is one tap away on %s", async placement => {
    const user = userEvent.setup();
    renderNav(placement);
    const opener = screen.getByRole("button", { name: "Tìm tính năng" });
    await user.click(opener);
    const dialog = screen.getByRole("dialog", { name: "Tìm tính năng" });
    expect(within(dialog).getByRole("searchbox")).toBeTruthy();
    expect(within(dialog).getByRole("link", { name: "Rubik Coach" }).getAttribute("href")).toBe("/coach");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Tìm tính năng" })).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it.each(["classic", "center", "side"] as const)("phone More exposes the same searchable features in %s style", async style => {
    window.localStorage.setItem(NAV_STYLE_KEY, style);
    const user = userEvent.setup();
    render(<ThemeProvider><BottomTabBar /></ThemeProvider>);
    await user.click(screen.getByRole("button", { name: "Thêm" }));
    const dialog = screen.getByRole("dialog", { name: "Các mục khác" });
    expect(within(dialog).getByRole("searchbox")).toBeTruthy();
    expect(within(dialog).getByRole("link", { name: "Rubik Coach" }).getAttribute("href")).toBe("/coach");
    expect(within(dialog).getByRole("link", { name: "So sánh hai người" }).getAttribute("href")).toBe("/wca/compare");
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
    for (const group of [/Giải Rubik/, /Luyện tập/, /Thi đấu/, /Góc vui/]) {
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
