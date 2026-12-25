// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { registerServiceWorker } from "./registerServiceWorker";

describe("registerServiceWorker", () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, "serviceWorker");
  });

  it("registers /sw.js after load and swallows a rejected registration", async () => {
    const rejected = Promise.reject(new Error("Rejected"));
    const caught = vi.spyOn(rejected, "catch");
    const register = vi.fn(() => rejected);
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { register } });

    registerServiceWorker();
    expect(register).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("load"));

    expect(register).toHaveBeenCalledWith("/sw.js", { scope: "/" });
    expect(caught).toHaveBeenCalled();
  });

  it("does nothing when the browser has no service worker", () => {
    const listen = vi.spyOn(window, "addEventListener");
    registerServiceWorker();
    expect(listen).not.toHaveBeenCalled();
    listen.mockRestore();
  });
});
