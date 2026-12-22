import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadFile } from "./browserDownload";

describe("downloadFile", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("creates an object URL, clicks an anchor and revokes the URL", () => {
    vi.useFakeTimers();
    const click = vi.fn();
    const createObjectURL = vi.fn(() => "blob:mock-url");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });

    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(click);

    downloadFile("report.csv", "text/csv;charset=utf-8", "content");

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
  });
});
