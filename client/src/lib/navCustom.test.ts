// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_NAV_CUSTOM, NAV_CUSTOM_KEY, readNavCustom, useNavCustom, writeNavCustom } from "./navCustom";

describe("navCustom", () => {
  afterEach(() => window.localStorage.removeItem(NAV_CUSTOM_KEY));

  it("chưa chọn gì hoặc dữ liệu hỏng thì theo mặc định", () => {
    expect(readNavCustom()).toEqual(DEFAULT_NAV_CUSTOM);
    window.localStorage.setItem(NAV_CUSTOM_KEY, "{xyz");
    expect(readNavCustom()).toEqual(DEFAULT_NAV_CUSTOM);
    window.localStorage.setItem(NAV_CUSTOM_KEY, "null");
    expect(readNavCustom()).toEqual(DEFAULT_NAV_CUSTOM);
  });

  it("cắt bớt khi quá số mục và bỏ mục trùng", () => {
    window.localStorage.setItem(
      NAV_CUSTOM_KEY,
      JSON.stringify({ hidden: ["fun", "fun", 3], pinned: ["/a", "/b", "/c", "/d"], tabs: ["/", "/", "/timer", "/history", "/daily", "/rooms"] })
    );
    expect(readNavCustom()).toEqual({ hidden: ["fun"], pinned: ["/a", "/b", "/c"], tabs: ["/", "/timer", "/history", "/daily"] });
  });

  it("ghi thì nơi đang mở cập nhật ngay, về mặc định thì xoá khoá", () => {
    const { result } = renderHook(() => useNavCustom());
    act(() => writeNavCustom({ ...DEFAULT_NAV_CUSTOM, hidden: ["fun"] }));
    expect(result.current.hidden).toEqual(["fun"]);
    act(() => writeNavCustom(DEFAULT_NAV_CUSTOM));
    expect(result.current).toEqual(DEFAULT_NAV_CUSTOM);
    expect(window.localStorage.getItem(NAV_CUSTOM_KEY)).toBeNull();
  });
});
