import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { ScrollToTop } from "./ScrollToTop";

describe("ScrollToTop", () => {
  let scrollTo: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    scrollTo = vi.fn();
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
  });
  afterEach(() => vi.restoreAllMocks());

  it("lên đầu trang khi đổi trang, không động khi chỉ đổi query", () => {
    const memory = memoryLocation({ path: "/timer", record: true });
    render(
      <Router hook={memory.hook}>
        <ScrollToTop />
      </Router>
    );
    expect(scrollTo).not.toHaveBeenCalled();

    act(() => memory.navigate("/history"));
    expect(scrollTo).toHaveBeenCalledTimes(1);

    act(() => memory.navigate("/history?tab=list"));
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it("để nguyên chỗ cuộn khi bấm Quay lại", () => {
    const memory = memoryLocation({ path: "/timer", record: true });
    render(
      <Router hook={memory.hook}>
        <ScrollToTop />
      </Router>
    );
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
      memory.navigate("/learn");
    });
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
