import { afterEach, describe, expect, it, vi } from "vitest";
import { shareOrCopy } from "./share";

afterEach(() => vi.unstubAllGlobals());

const data = { title: "t", url: "https://x.test/replay" };

describe("shareOrCopy", () => {
  it("uses the share sheet when the browser has one", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { share, clipboard: { writeText: vi.fn() } });
    expect(await shareOrCopy(data)).toBe("shared");
    expect(share).toHaveBeenCalledWith(data);
  });

  it("treats a dismissed share sheet as handled, without copying", async () => {
    const writeText = vi.fn();
    vi.stubGlobal("navigator", {
      share: vi.fn().mockRejectedValue(new DOMException("closed", "AbortError")),
      clipboard: { writeText },
    });
    expect(await shareOrCopy(data)).toBe("shared");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("copies the link when there is no share sheet", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    expect(await shareOrCopy(data)).toBe("copied");
    expect(writeText).toHaveBeenCalledWith(data.url);
  });

  it("falls back to copying when sharing fails, and reports failure if that fails too", async () => {
    vi.stubGlobal("navigator", {
      share: vi.fn().mockRejectedValue(new Error("nope")),
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    expect(await shareOrCopy(data)).toBe("failed");
  });
});
