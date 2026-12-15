import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { LayoutSheetPanel as LayoutSheet } from "./LayoutSheetPanel";

function setup() {
  const handlers = { onPreset: vi.fn(), onToggle: vi.fn(), onReorder: vi.fn(), onReset: vi.fn(), onOpenChange: vi.fn() };
  render(
    <LanguageProvider>
      <LayoutSheet
        open
        title="Bố cục Timer"
        preset="balanced"
        blocks={[
          { id: "stats", label: "Thống kê", visible: true },
          { id: "phase", label: "Thanh giai đoạn", visible: false },
        ]}
        {...handlers}
      />
    </LanguageProvider>
  );
  return handlers;
}

describe("LayoutSheet", () => {
  it("switches preset, toggles a block and resets", () => {
    const h = setup();
    fireEvent.click(screen.getByRole("button", { name: /Phân tích|Analysis/ }));
    expect(h.onPreset).toHaveBeenCalledWith("analysis");
    fireEvent.click(screen.getByRole("switch", { name: /Thanh giai đoạn|Phase bar/ }));
    expect(h.onToggle).toHaveBeenCalledWith("phase", true);
    fireEvent.click(screen.getByRole("button", { name: /Đặt lại|Reset/ }));
    expect(h.onReset).toHaveBeenCalled();
  });
});

describe("LayoutSheet saved layouts", () => {
  it("saves the current layout by name, applies and deletes one", () => {
    const custom = {
      items: [{ id: "a1", name: "Đi thi", preset: "focus" as const, overrides: {}, order: [] }],
      activeId: null,
      canSave: true,
      save: vi.fn(),
      apply: vi.fn(),
      remove: vi.fn(),
    };
    render(
      <LanguageProvider>
        <LayoutSheet open title="T" preset="balanced" blocks={[]} onPreset={vi.fn()} onToggle={vi.fn()} onReorder={vi.fn()} onReset={vi.fn()} onOpenChange={vi.fn()} custom={custom} />
      </LanguageProvider>
    );
    const save = screen.getByRole("button", { name: /Lưu bố cục này|Save this layout/ });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: /Tên bố cục|Layout name/ }), { target: { value: "Luyện F2L" } });
    fireEvent.click(save);
    expect(custom.save).toHaveBeenCalledWith("Luyện F2L");
    fireEvent.click(screen.getByRole("button", { name: "Đi thi" }));
    expect(custom.apply).toHaveBeenCalledWith("a1");
    fireEvent.click(screen.getByLabelText(/(Xóa bố cục đã lưu|Delete saved layout): Đi thi/));
    expect(custom.remove).toHaveBeenCalledWith("a1");
  });

  it("explains when the list is full", () => {
    render(
      <LanguageProvider>
        <LayoutSheet open title="T" preset="balanced" blocks={[]} onPreset={vi.fn()} onToggle={vi.fn()} onReorder={vi.fn()} onReset={vi.fn()} onOpenChange={vi.fn()}
          custom={{ items: [], activeId: null, canSave: false, save: vi.fn(), apply: vi.fn(), remove: vi.fn() }} />
      </LanguageProvider>
    );
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText(/5/)).toBeTruthy();
  });
});

describe("LayoutSheet device switch", () => {
  it("turns on a separate layout for the current kind of device", () => {
    const device = { type: "phone" as const, separate: false, setSeparate: vi.fn() };
    render(
      <LanguageProvider>
        <LayoutSheet open title="T" preset="balanced" blocks={[]} onPreset={vi.fn()} onToggle={vi.fn()} onReorder={vi.fn()} onReset={vi.fn()} onOpenChange={vi.fn()} device={device} />
      </LanguageProvider>
    );
    const toggle = screen.getByRole("switch", { name: /Bố cục riêng cho điện thoại|Separate layout for phones/ });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    fireEvent.click(toggle);
    expect(device.setSeparate).toHaveBeenCalledWith(true);
  });
});
