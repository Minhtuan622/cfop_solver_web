import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { CFOP_CLOUD_SYNC_EVENT } from "@/lib/cloudSyncSignal";
import { setCustomAlgorithm, writeCustomAlgorithms } from "./cfopCustomAlgorithms";
import { useCfopCustomAlgorithms } from "./useCfopCustomAlgorithms";

afterEach(() => window.localStorage.clear());

it("chấm một case (báo đồng bộ) mà công thức không đổi thì giữ nguyên, để nút Hoàn tác không biến mất", () => {
  const { result } = renderHook(() => useCfopCustomAlgorithms());
  const held = result.current.custom;
  act(() => void window.dispatchEvent(new Event(CFOP_CLOUD_SYNC_EVENT)));
  expect(result.current.custom).toBe(held);
  act(() => {
    writeCustomAlgorithms(setCustomAlgorithm({}, "PLL-T", "R U R' U'"));
    window.dispatchEvent(new Event(CFOP_CLOUD_SYNC_EVENT));
  });
  expect(result.current.custom).not.toBe(held);
});
