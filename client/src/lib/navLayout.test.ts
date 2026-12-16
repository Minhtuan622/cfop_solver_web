// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_TABLET_NAV_POSITION,
  TABLET_NAV_POSITION_KEY,
  readTabletNavPosition,
  useTabletNavPosition,
} from "./navLayout";

afterEach(() => localStorage.clear());

describe("vị trí navbar trên máy tính bảng", () => {
  it("mặc định ở trên, bỏ qua giá trị lạ", () => {
    expect(readTabletNavPosition()).toBe(DEFAULT_TABLET_NAV_POSITION);
    localStorage.setItem(TABLET_NAV_POSITION_KEY, "middle");
    expect(readTabletNavPosition()).toBe("top");
  });

  it("đổi vị trí thì lưu lại và mọi nơi đang dùng cập nhật ngay", () => {
    const first = renderHook(() => useTabletNavPosition());
    const second = renderHook(() => useTabletNavPosition());
    act(() => first.result.current[1]("right"));
    expect(localStorage.getItem(TABLET_NAV_POSITION_KEY)).toBe("right");
    expect(second.result.current[0]).toBe("right");
  });
});
