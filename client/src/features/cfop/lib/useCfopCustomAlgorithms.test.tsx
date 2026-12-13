// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { CUSTOM_ALGORITHMS_STORE, readCustomAlgorithms } from "./cfopCustomAlgorithms";
import { useCfopCustomAlgorithms } from "./useCfopCustomAlgorithms";

beforeEach(() => localStorage.clear());

describe("useCfopCustomAlgorithms", () => {
  it("hai tab cùng mở: lưu ở tab này không xoá công thức tab kia vừa lưu", () => {
    const view = renderHook(() => useCfopCustomAlgorithms());
    // Tab kia ghi thẳng vào localStorage; tab này chưa nhận sự kiện storage nào.
    localStorage.setItem(CUSTOM_ALGORITHMS_STORE, JSON.stringify({ "OLL-27": { algorithm: "R U R' U R U2 R' U2", updatedAt: Date.now() } }));
    act(() => view.result.current.setAlgorithm("OLL-26", "R U2 R' U' R U' R' U2"));
    expect(Object.keys(readCustomAlgorithms()).sort()).toEqual(["OLL-26", "OLL-27"]);
    expect(view.result.current.custom["OLL-27"]?.algorithm).toBe("R U R' U R U2 R' U2");
  });

  it("tab khác ghi thì đọc lại", () => {
    const view = renderHook(() => useCfopCustomAlgorithms());
    localStorage.setItem(CUSTOM_ALGORITHMS_STORE, JSON.stringify({ "PLL-T": { algorithm: "R U R'", updatedAt: 5 } }));
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: CUSTOM_ALGORITHMS_STORE }));
    });
    expect(view.result.current.custom["PLL-T"]?.algorithm).toBe("R U R'");
  });
});
