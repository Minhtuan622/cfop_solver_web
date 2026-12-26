// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { afterPaint } from "./afterPaint";

describe("afterPaint", () => {
  it("chạy đúng một lần, và chạy ngay khi trang sắp đóng", async () => {
    const task = vi.fn();
    afterPaint(task);
    expect(task).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("pagehide"));
    expect(task).toHaveBeenCalledTimes(1);
    await new Promise(resolve => setTimeout(resolve, 150));
    expect(task).toHaveBeenCalledTimes(1);
  });
});
