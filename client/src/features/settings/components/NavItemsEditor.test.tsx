// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NAV_CUSTOM_KEY, readNavCustom } from "@/lib/navCustom";

const mode = vi.hoisted(() => ({ value: "phone" }));
vi.mock("@/lib/navLayout", async importOriginal => ({
  ...(await importOriginal<typeof import("@/lib/navLayout")>()),
  useNavMode: () => mode.value,
}));

import { NavItemsEditor } from "./NavItemsEditor";

afterEach(() => {
  cleanup();
  window.localStorage.removeItem(NAV_CUSTOM_KEY);
});

describe("NavItemsEditor", () => {
  it("điện thoại: bỏ, thêm, đổi chỗ và trả về mặc định", async () => {
    mode.value = "phone";
    const user = userEvent.setup();
    render(<NavItemsEditor />);

    // Thanh đang đủ bốn mục nên chưa thêm được.
    expect((screen.getByRole("button", { name: "Hằng ngày" }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: "Bỏ Kết quả" }));
    await user.click(screen.getByRole("button", { name: "Hằng ngày" }));
    expect(readNavCustom().tabs).toEqual(["/", "/community", "/timer", "/daily"]);
    await user.click(screen.getByRole("button", { name: "Đưa Hằng ngày lên" }));
    expect(readNavCustom().tabs).toEqual(["/", "/community", "/daily", "/timer"]);
    await user.click(screen.getByRole("button", { name: "Về mặc định" }));
    expect(readNavCustom().tabs).toBeNull();
  });

  it("máy tính: tắt một menu, ghim tối đa ba trang", async () => {
    mode.value = "desktop";
    const user = userEvent.setup();
    render(<NavItemsEditor />);

    await user.click(screen.getByRole("switch", { name: "Góc vui" }));
    for (const name of ["Kết quả", "Rubik ảo", "Hằng ngày"]) await user.click(screen.getByRole("button", { name }));
    expect(readNavCustom()).toMatchObject({ hidden: ["fun"], pinned: ["/history", "/play", "/daily"] });
    expect((screen.getByRole("button", { name: "Xếp hạng" }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: "Về mặc định" }));
    expect(readNavCustom()).toMatchObject({ hidden: [], pinned: [] });
  });
});
