// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { fireEvent } from "@testing-library/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { SolveTimer } from "./SolveTimer";

const onModeChange = vi.fn();
const onComplete = vi.fn();
const mount = (holdMs: number) =>
  render(
    <LanguageProvider>
      <SolveTimer inspectionEnabled={false} holdMs={holdMs} onModeChange={onModeChange} onComplete={onComplete} />
    </LanguageProvider>
  );
const press = (code: string) => fireEvent.keyDown(window, { code });
const release = (code: string) => fireEvent.keyUp(window, { code });
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe("SolveTimer hold to start and stop with any key", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"] });
    onModeChange.mockClear();
    onComplete.mockClear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("does not start when the key is released too early", () => {
    mount(300);
    press("Space");
    wait(100);
    release("Space");
    expect(onModeChange).not.toHaveBeenCalledWith("running");
  });

  it("starts after holding long enough and stops on any key", () => {
    mount(300);
    press("Space");
    wait(320);
    release("Space");
    expect(onModeChange).toHaveBeenLastCalledWith("running");
    wait(5_000);
    press("KeyJ");
    expect(onModeChange).toHaveBeenLastCalledWith("completed");
    // Lượt được lưu sau khi số dừng đã vẽ xong.
    expect(onComplete).not.toHaveBeenCalled();
    wait(100);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0].elapsedMs).toBeGreaterThanOrEqual(5_000);
  });

  it("ignores window-switching keys and gives DNF on Escape even from a focused button", () => {
    const view = mount(0);
    press("Space");
    release("Space");
    fireEvent.keyDown(window, { code: "AltLeft", key: "Alt", altKey: true });
    fireEvent.keyDown(window, { code: "Tab", key: "Tab" });
    fireEvent.keyDown(window, { code: "ControlLeft", key: "Control", ctrlKey: true });
    fireEvent.keyDown(window, { code: "KeyR", key: "r", ctrlKey: true });
    expect(onComplete).not.toHaveBeenCalled();
    const button = document.createElement("button");
    view.container.appendChild(button);
    fireEvent.keyDown(button, { code: "Escape", key: "Escape" });
    wait(100);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0].automaticPenalty).toBe("DNF");
  });
});

describe("SolveTimer and a focused button", () => {
  it("starts with Space after a button was clicked, but leaves Space to a button reached with Tab", () => {
    onModeChange.mockClear();
    const view = mount(0);
    const button = document.createElement("button");
    view.container.appendChild(button);
    // Ô chọn (Radix) tự mở khi nhận phím cách: phím dành cho đồng hồ không được tới nút.
    const ownKeyDown = vi.fn();
    button.addEventListener("keydown", ownKeyDown);
    button.focus();
    fireEvent.keyDown(button, { code: "Tab", key: "Tab" });
    fireEvent.keyDown(button, { code: "Space", key: " " });
    fireEvent.keyUp(button, { code: "Space", key: " " });
    expect(onModeChange).not.toHaveBeenCalledWith("running");
    fireEvent.pointerDown(button);
    ownKeyDown.mockClear();
    fireEvent.keyDown(button, { code: "Space", key: " " });
    expect(ownKeyDown).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(button);
    release("Space");
    expect(onModeChange).toHaveBeenLastCalledWith("running");
    cleanup();
  });
});

describe("SolveTimer behind a dialog", () => {
  it("ignores Space while a dialog is open over the page", () => {
    onModeChange.mockClear();
    render(
      <LanguageProvider>
        <SolveTimer inspectionEnabled={false} onModeChange={onModeChange} />
      </LanguageProvider>
    );
    const dialog = document.body.appendChild(document.createElement("div"));
    dialog.setAttribute("role", "dialog");
    onModeChange.mockClear();
    fireEvent.keyDown(dialog, { code: "Space" });
    fireEvent.keyUp(dialog, { code: "Space" });
    expect(onModeChange).not.toHaveBeenCalledWith("running");
    dialog.remove();
    fireEvent.keyDown(window, { code: "Space" });
    fireEvent.keyUp(window, { code: "Space" });
    expect(onModeChange).toHaveBeenLastCalledWith("running");
    cleanup();
  });
});
