// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { destinationFocusPending, focusDestination } from "./focusDestination";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});

function destinationFixture() {
  vi.useFakeTimers();
  document.body.innerHTML = '<button id="source">Find page</button><main id="main-content"><h1>Learn</h1><button id="next">Next</button></main>';
  const source = document.querySelector<HTMLButtonElement>("#source")!;
  const heading = document.querySelector<HTMLElement>("h1")!;
  const next = document.querySelector<HTMLButtonElement>("#next")!;
  vi.spyOn(heading, "getClientRects").mockReturnValue({ length: 1 } as DOMRectList);
  source.focus();
  return {source, heading, next};
}

it.each([80, 120])("retains focus already moved into the destination at %ims", elapsed => {
  const {next} = destinationFixture();
  focusDestination();
  vi.advanceTimersByTime(elapsed);
  next.focus();
  vi.advanceTimersByTime(180-elapsed);
  expect(document.activeElement).toBe(next);
  expect(destinationFocusPending()).toBe(false);
});

it("still moves focus to a stable heading after navigation without interaction", () => {
  const {source, heading} = destinationFixture();
  focusDestination();
  source.remove();
  vi.advanceTimersByTime(180);
  expect(document.activeElement).toBe(heading);
  expect(destinationFocusPending()).toBe(false);
});

it("still stops delayed focus after a keyboard action", () => {
  const {next} = destinationFixture();
  focusDestination();
  vi.advanceTimersByTime(120);
  next.focus();
  next.dispatchEvent(new KeyboardEvent("keydown", {key:"Enter", bubbles:true}));
  vi.advanceTimersByTime(60);
  expect(document.activeElement).toBe(next);
  expect(destinationFocusPending()).toBe(false);
});

it("does not steal focus from a destination dialog", () => {
  const {source} = destinationFixture();
  focusDestination();
  const dialog = document.createElement("div");
  dialog.setAttribute("role", "dialog");
  document.body.append(dialog);
  vi.advanceTimersByTime(180);
  expect(document.activeElement).toBe(source);
  expect(destinationFocusPending()).toBe(false);
});

it("không lỗi khi môi trường đã gỡ trước lúc hẹn giờ chạy", () => {
  vi.useFakeTimers();
  focusDestination();
  vi.stubGlobal("window", undefined);
  vi.stubGlobal("document", undefined);
  expect(() => vi.advanceTimersByTime(500)).not.toThrow();
});
