import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { LayoutSheet } from "./LayoutSheet";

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
