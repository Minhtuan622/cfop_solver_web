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

it("does not treat History's passive transfer group focus as a user control", () => {
  const {heading} = destinationFixture();
  const group = document.createElement("div");
  group.setAttribute("role", "group");
  group.tabIndex = -1;
  group.innerHTML = '<button>Import JSON</button>';
  document.querySelector("#main-content")!.append(group);
  focusDestination();
  // History's backup intent intentionally focuses its group after 60ms.
  window.setTimeout(() => group.focus({preventScroll: true}), 60);
  vi.advanceTimersByTime(60);
  expect(document.activeElement).toBe(group);
  vi.advanceTimersByTime(120);
  expect(document.activeElement).toBe(heading);
  expect(destinationFocusPending()).toBe(false);
});

it.each([
  '<input/>', '<select tabindex="-1"><option>One</option></select>', '<a href="#" tabindex="-1">Link</a>',
  '<div role="button" tabindex="-1">Custom</div>', '<div role="tab" tabindex="-1">Tab</div>',
  '<div tabindex="0">Tabbable</div>',
])("respects an already focused interactive destination target %s", markup => {
  destinationFixture();
  const main = document.querySelector("#main-content")!;
  main.insertAdjacentHTML("beforeend", markup);
  const control = main.lastElementChild as HTMLElement;
  focusDestination();
  vi.advanceTimersByTime(120);
  control.focus();
  expect(document.activeElement).toBe(control);
  vi.advanceTimersByTime(60);
  expect(document.activeElement).toBe(control);
  expect(destinationFocusPending()).toBe(false);
});

it("still falls back to main when no heading is ready and no control received focus", () => {
  const {heading} = destinationFixture();
  heading.remove();
  focusDestination();
  vi.advanceTimersByTime(4200);
  expect(document.activeElement).toBe(document.querySelector("#main-content"));
  expect(destinationFocusPending()).toBe(false);
});

it("không lỗi khi môi trường đã gỡ trước lúc hẹn giờ chạy", () => {
  vi.useFakeTimers();
  focusDestination();
  vi.stubGlobal("window", undefined);
  vi.stubGlobal("document", undefined);
  expect(() => vi.advanceTimersByTime(500)).not.toThrow();
});
