import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { readLayoutStore } from "@/lib/layoutPrefs";
import { LayoutSettingsSection } from "./LayoutSettingsSection";

vi.mock("sonner", () => ({ toast: vi.fn() }));

const renderSection = () =>
  render(
    <LanguageProvider>
      <LayoutSettingsSection />
    </LanguageProvider>
  );

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(
    "cfop-layout-v1",
    JSON.stringify({
      timer: { preset: "focus", overrides: {}, order: [], custom: [{ id: "x", name: "Thi", preset: "focus", overrides: {}, order: [] }] },
      history: { preset: "balanced", overrides: { summary: false }, order: [] },
      daily: { preset: "balanced", overrides: {}, order: [], devices: { phone: { preset: "focus", overrides: {}, order: [] } } },
    })
  );
});
afterEach(cleanup);

describe("Cài đặt: bố cục các trang", () => {
  it("marks customized pages and resets one", () => {
    renderSection();
    const resetHistory = screen.getByRole("button", { name: /(Đặt lại|Reset): (Kết quả|Results)/ });
    expect(screen.queryByRole("button", { name: /(Đặt lại|Reset): (Trang chủ|Home)/ })).toBeNull();
    expect(screen.getByText(/· (riêng cho điện thoại|separate for phones)$/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /(Đặt lại|Reset): (Hằng ngày|Daily)/ }));
    expect(screen.queryByText(/· (riêng cho điện thoại|separate for phones)$/)).toBeNull();
    expect(screen.queryByRole("button", { name: /(Đặt lại|Reset): (Hằng ngày|Daily)/ })).toBeNull();
    fireEvent.click(resetHistory);
    expect(screen.queryByRole("button", { name: /(Đặt lại|Reset): (Kết quả|Results)/ })).toBeNull();
    expect(readLayoutStore().history).toMatchObject({ preset: "balanced", overrides: {} });
  });

  it("resets all pages but keeps named layouts", () => {
    renderSection();
    fireEvent.click(screen.getByRole("button", { name: /^(Đặt lại tất cả|Reset all)$/ }));
    const timer = readLayoutStore().timer as { preset: string; custom: unknown[] };
    expect(timer.preset).toBe("balanced");
    expect(timer.custom).toHaveLength(1);
    expect(screen.getByRole("button", { name: /^(Đặt lại tất cả|Reset all)$/ })).toBeDisabled();
    expect(screen.getByText(/1 (bố cục đã lưu|saved)/)).toBeInTheDocument();
  });

  it("can undo a reset", () => {
    renderSection();
    const before = readLayoutStore();
    fireEvent.click(screen.getByRole("button", { name: /^(Đặt lại tất cả|Reset all)$/ }));
    const options = vi.mocked(toast).mock.calls[0][1] as unknown as { action: { onClick: () => void } };
    act(() => options.action.onClick());
    expect(readLayoutStore()).toEqual(before);
    expect(screen.getByRole("button", { name: /^(Đặt lại tất cả|Reset all)$/ })).toBeEnabled();
  });

  it("shows one line when every page uses the default", () => {
    localStorage.clear();
    renderSection();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText(/(bố cục mặc định|default layout)/)).toBeInTheDocument();
  });
});
