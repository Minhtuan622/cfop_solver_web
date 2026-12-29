// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { focusDestination } from "./focusDestination";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("không lỗi khi môi trường đã gỡ trước lúc hẹn giờ chạy", () => {
  vi.useFakeTimers();
  focusDestination();
  vi.stubGlobal("window", undefined);
  vi.stubGlobal("document", undefined);
  expect(() => vi.advanceTimersByTime(500)).not.toThrow();
});
