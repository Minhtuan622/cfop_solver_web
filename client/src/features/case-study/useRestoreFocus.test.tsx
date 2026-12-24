// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { useRestoreFocus } from "./useRestoreFocus";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Card({ step }: { step: string }) {
  const ref = useRestoreFocus<HTMLDivElement>(step);
  return (
    <>
      <input aria-label="ô khác" />
      <div ref={ref} tabIndex={-1} id="card" />
    </>
  );
}

afterEach(() => document.body.replaceChildren());

it("chỉ lấy lại tiêu điểm khi nó đã rơi mất", () => {
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  act(() => root.render(<Card step="a" />));
  expect(document.activeElement).toBe(document.body);
  act(() => root.render(<Card step="b" />));
  expect(document.activeElement?.id).toBe("card");
  host.querySelector("input")!.focus();
  act(() => root.render(<Card step="c" />));
  expect(document.activeElement?.tagName).toBe("INPUT");
  act(() => root.unmount());
});

it("sang case khác mà đầu thẻ đã trôi mất thì cuộn lại, đổi trạng thái thì không", () => {
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  act(() => root.render(<Card step="a:true" />));
  const card = host.querySelector<HTMLElement>("#card")!;
  card.getBoundingClientRect = () => ({ top: -200 }) as DOMRect;
  const scroll = vi.fn();
  card.scrollIntoView = scroll;
  act(() => root.render(<Card step="a:false" />));
  expect(scroll).not.toHaveBeenCalled();
  act(() => root.render(<Card step="b:true" />));
  expect(scroll).toHaveBeenCalledOnce();
  act(() => root.unmount());
});
