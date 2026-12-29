import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useReadingPosition } from "./readingPosition";

function List({ ready = true }: { ready?: boolean }) {
  useReadingPosition("/list", ready);
  return null;
}
let top = 0;
beforeEach(() => {
  top = 0;
  window.history.replaceState(null, "", "/list");
  vi.spyOn(window, "scrollY", "get").mockImplementation(() => top);
  vi.spyOn(window, "scrollTo").mockImplementation(((options: ScrollToOptions) => { top = options.top ?? 0; }) as typeof window.scrollTo);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const scrollAndLeave = () => {
  const view = render(<List />);
  top = 900;
  window.dispatchEvent(new Event("scroll"));
  // Trang mới chưa dựng xong nhưng đường dẫn đã đổi: lần cuộn về đầu không được ghi đè.
  window.history.replaceState(null, "", "/person");
  top = 0;
  window.dispatchEvent(new Event("scroll"));
  view.unmount();
  window.history.replaceState(null, "", "/list");
};

it("bấm Quay lại thì về đúng chỗ đang đọc, chờ danh sách có bài mới cuộn", () => {
  scrollAndLeave();
  window.dispatchEvent(new PopStateEvent("popstate"));
  const view = render(<List ready={false} />);
  expect(top).toBe(0);
  act(() => view.rerender(<List />));
  expect(top).toBe(900);
});

it("mở lại bằng liên kết thì vẫn từ đầu trang", () => {
  scrollAndLeave();
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.dispatchEvent(new Event("pointerdown"));
  render(<List />);
  expect(top).toBe(0);
});
