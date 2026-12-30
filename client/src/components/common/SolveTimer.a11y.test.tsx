// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { handleBack } from "@/lib/nativeBack";
import { SolveTimer } from "./SolveTimer";

const press = (code: string) => fireEvent.keyDown(window, { code });
const release = (code: string) => fireEvent.keyUp(window, { code });
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

function mount(fillOnPhone = false) {
  const onComplete = vi.fn();
  const view = render(
    <LanguageProvider>
      <nav data-testid="nav">
        <button type="button">Cộng đồng</button>
      </nav>
      <div>
        <SolveTimer inspectionEnabled={false} fillOnPhone={fillOnPhone} onComplete={onComplete} />
      </div>
    </LanguageProvider>,
  );
  return { ...view, onComplete };
}

describe("SolveTimer khi đang giải", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("gỡ phần bị che khỏi Tab và trả lại khi dừng, mỗi lượt ghi một lần", () => {
    const { getByTestId, getByRole, onComplete } = mount();
    const nav = getByTestId("nav");
    const hidden = nav.querySelector("button")!;
    hidden.focus();
    // Nút đang focus không nhận phím cách của đồng hồ; chạm vùng trống rồi mới bấm giờ.
    hidden.blur();

    press("Space");
    release("Space");
    expect(nav.hasAttribute("inert")).toBe(true);
    expect(getByRole("group").closest("[inert]")).toBeNull();

    wait(500);
    press("Space");
    release("Space");
    wait(200);
    expect(nav.hasAttribute("inert")).toBe(false);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("nút Back của Android dừng và lưu lượt đang chạy thay vì rời trang", () => {
    const { onComplete } = mount();
    const minimize = vi.fn();
    press("Space");
    wait(400);
    release("Space");
    wait(1_500);
    act(() => handleBack({ canGoBack: false, minimize }));
    wait(200);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(minimize).not.toHaveBeenCalled();
    act(() => handleBack({ canGoBack: false, minimize }));
    expect(minimize).toHaveBeenCalledTimes(1);
  });

  it("không đọc số đang chạy, chỉ đọc khi đổi trạng thái", () => {
    const { getByRole, container } = mount();
    press("Space");
    release("Space");
    const status = container.querySelector('p.sr-only[role="status"]')!;
    const running = status.textContent;
    wait(1_000);
    expect(status.textContent).toBe(running);
    expect(container.querySelector("[aria-live]")).toBeNull();
    press("Space");
    expect(status.textContent).toMatch(/01\.\d\d/);
    expect(getByRole("timer").textContent).toMatch(/01\.\d\d/);
  });

  it("trình đọc màn hình bật và dừng đồng hồ bằng một nút thật, mỗi lượt ghi một lần", () => {
    const { container, getByRole, onComplete } = mount(true);
    const button = container.querySelector<HTMLButtonElement>("[data-timer-assist]")!;
    expect(button.textContent).toBe("Bắt đầu giải");
    button.focus();
    fireEvent.click(button);
    expect(button.textContent).toBe("Dừng đồng hồ");
    expect(document.activeElement).toBe(button);
    expect(button.closest("[inert]")).toBeNull();
    wait(2_000);
    // Phím dừng xong, Firefox vẫn sinh cú bấm khi nhả phím: không được chạy lượt thứ hai.
    fireEvent.keyDown(button, { code: "Space", key: " " });
    fireEvent.click(button);
    wait(500);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(getByRole("timer").textContent).toMatch(/02\.\d\d/);
    expect(button.textContent).toBe("Bắt đầu giải");
    fireEvent.click(button);
    wait(1_000);
    fireEvent.click(button);
    wait(200);
    expect(onComplete).toHaveBeenCalledTimes(2);
  });
});
