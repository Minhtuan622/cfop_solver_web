// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_TABLET_NAV_POSITION,
  NAV_STYLE_KEY,
  TABLET_NAV_POSITION_KEY,
  readNavStyle,
  readTabletNavPosition,
  tabletPlacement,
  useTabletNavPosition,
  writeNavStyle,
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

describe("kiểu thanh điều hướng", () => {
  afterEach(() => window.localStorage.removeItem(NAV_STYLE_KEY));

  it("mặc định là gọn gàng, giá trị lạ thì bỏ qua", () => {
    expect(readNavStyle()).toBe("classic");
    window.localStorage.setItem(NAV_STYLE_KEY, "xyz");
    expect(readNavStyle()).toBe("classic");
    writeNavStyle("center");
    expect(readNavStyle()).toBe("center");
  });

  it("kiểu cột bên đặt máy tính bảng ở trái hoặc phải", () => {
    expect(tabletPlacement("side", "top")).toBe("left");
    expect(tabletPlacement("side", "right")).toBe("right");
    expect(tabletPlacement("classic", "bottom")).toBe("bottom");
  });
});
