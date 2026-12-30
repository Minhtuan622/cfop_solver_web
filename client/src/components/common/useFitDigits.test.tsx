// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { useFitDigits } from "./useFitDigits";

function Clock() {
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLParagraphElement>(null);
  useFitDigits(box, line, "88.88", "a");
  return <div ref={box}><p ref={line} style={{ fontSize: "120px" }}><span className="cfop-digits-text">00.00</span></p></div>;
}

afterEach(() => vi.restoreAllMocks());

it.each([1, 1.3, 2])("số vẫn vừa khung khi máy phóng chữ %s lần", systemFontScale => {
  const drawn = (element: Element) => {
    const text = element.closest("p")!;
    return Number.parseFloat(getComputedStyle(text).fontSize) * systemFontScale * 4;
  };
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(320);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) { return drawn(this); });
  const { container } = render(<Clock />);
  expect(drawn(container.querySelector("p")!)).toBeLessThanOrEqual(320);
});
