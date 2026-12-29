import { afterEach, describe, expect, it, vi } from "vitest";
import { installStaleBuildReload, STALE_BUILD_RELOAD_KEY } from "./staleBuildReload";

const preloadError = () => new Event("vite:preloadError", { cancelable: true });

describe("installStaleBuildReload", () => {
  let uninstall: (() => void) | undefined;

  afterEach(() => {
    uninstall?.();
    window.sessionStorage.clear();
  });

  const install = (time: number) => {
    const reload = vi.fn();
    const target = {
      addEventListener: window.addEventListener.bind(window),
      removeEventListener: window.removeEventListener.bind(window),
      sessionStorage: window.sessionStorage,
      location: { reload },
    };
    uninstall = installStaleBuildReload(target, () => time);
    return reload;
  };

  it("reloads the page once when a chunk from an older build is gone", () => {
    const reload = install(100_000);
    const event = preloadError();

    window.dispatchEvent(event);

    expect(reload).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
    expect(window.sessionStorage.getItem(STALE_BUILD_RELOAD_KEY)).toBe("100000");
  });

  it("lets the error reach the error screen when the page was just reloaded for it", () => {
    window.sessionStorage.setItem(STALE_BUILD_RELOAD_KEY, "90000");
    const reload = install(100_000);
    const event = preloadError();

    window.dispatchEvent(event);

    expect(reload).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it("tries again once the last reload is long past", () => {
    window.sessionStorage.setItem(STALE_BUILD_RELOAD_KEY, "1000");
    const reload = install(100_000);

    window.dispatchEvent(preloadError());

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a solve is being timed", { document: { body: { dataset: { timerFocus: "true" } } } }],
    ["the device is offline", { navigator: { onLine: false } }],
  ])("never reloads while %s", (_name, extra) => {
    const reload = vi.fn();
    uninstall = installStaleBuildReload(
      {
        addEventListener: window.addEventListener.bind(window),
        removeEventListener: window.removeEventListener.bind(window),
        sessionStorage: window.sessionStorage,
        location: { reload },
        ...(extra as object),
      },
      () => 100_000
    );
    window.dispatchEvent(preloadError());
    expect(reload).not.toHaveBeenCalled();
  });
});
