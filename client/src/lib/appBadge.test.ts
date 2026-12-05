import { afterEach, describe, expect, it, vi } from "vitest";
import { setAppBadgeCount } from "./appBadge";

afterEach(() => vi.unstubAllGlobals());

describe("setAppBadgeCount", () => {
  it("sets a capped badge and clears it at zero", async () => {
    const setAppBadge = vi.fn().mockResolvedValue(undefined);
    const clearAppBadge = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { setAppBadge, clearAppBadge });
    await setAppBadgeCount(250);
    expect(setAppBadge).toHaveBeenCalledWith(99);
    await setAppBadgeCount(0);
    expect(clearAppBadge).toHaveBeenCalled();
  });

  it("does nothing when unsupported or when the browser rejects", async () => {
    vi.stubGlobal("navigator", {});
    await expect(setAppBadgeCount(3)).resolves.toBeUndefined();
    vi.stubGlobal("navigator", { setAppBadge: vi.fn().mockRejectedValue(new Error("denied")) });
    await expect(setAppBadgeCount(3)).resolves.toBeUndefined();
  });
});
