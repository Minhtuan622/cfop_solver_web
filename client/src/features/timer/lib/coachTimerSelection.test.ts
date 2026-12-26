// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { persistCoachTimerSelection } from "./coachTimerSelection";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("Coach setup preferences", () => {
  it("writes only the confirmed 3×3 Timer selection", () => {
    localStorage.setItem("cfop-timer-session-222", "old");
    expect(persistCoachTimerSelection("f2l", "practice:id")).toBe(true);
    expect(localStorage.getItem("cfop-timer-event")).toBe("333");
    expect(localStorage.getItem("cfop-timer-practice")).toBe("f2l");
    expect(localStorage.getItem("cfop-timer-session-333")).toBe("practice:id");
    expect(localStorage.getItem("cfop-timer-session-222")).toBe("old");
  });

  it("rolls back changed preferences when the requested practice session selection cannot be written", () => {
    localStorage.setItem("cfop-timer-event", "222");
    localStorage.setItem("cfop-timer-session-333", "old");
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
      if (key === "cfop-timer-session-333") throw new DOMException("full", "QuotaExceededError");
      original.call(this, key, value);
    });
    expect(persistCoachTimerSelection("pll", "practice:new")).toBe(false);
    expect(localStorage.getItem("cfop-timer-event")).toBe("222");
    expect(localStorage.getItem("cfop-timer-practice")).toBeNull();
    expect(localStorage.getItem("cfop-timer-session-333")).toBe("old");
  });
});
