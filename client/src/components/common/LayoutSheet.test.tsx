import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { LayoutSheet } from "./LayoutSheet";

function sheet(open: boolean) {
  return (
    <LanguageProvider>
      <LayoutSheet
        open={open}
        title="Bố cục Timer"
        preset="balanced"
        blocks={[{ id: "stats", label: "Thống kê", visible: true }]}
        onPreset={vi.fn()}
        onToggle={vi.fn()}
        onReorder={vi.fn()}
        onReset={vi.fn()}
        onOpenChange={vi.fn()}
      />
    </LanguageProvider>
  );
}

describe("LayoutSheet (tải lười)", () => {
  it("không dựng gì khi chưa mở lần nào", () => {
    render(sheet(false));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("tải bảng bố cục khi mở", async () => {
    const view = render(sheet(false));
    view.rerender(sheet(true));
    expect(await screen.findByRole("dialog", { name: "Bố cục Timer" })).toBeInTheDocument();
  });
});
