// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/LanguageContext", async () => {
  const { translate } = await import("@/lib/i18n");
  return {
    useLanguage: () => ({
      language: "vi" as const,
      t: (key: string, params?: Record<string, string | number>) => translate("vi", key, params),
    }),
  };
});

import { SmartCubeBar } from "./SmartCubeBar";

afterEach(cleanup);

const base = { cubeName: "GoCube", batteryPercent: 87, errorKey: null, onConnect: vi.fn(), onDisconnect: vi.fn() };

describe("SmartCubeBar", () => {
  it("pin yếu nói rõ còn bao nhiêu và nên làm gì, vẫn giữ kết nối", () => {
    render(<SmartCubeBar {...base} status="connected" batteryPercent={15} lowBattery />);
    expect(screen.getByRole("status").textContent).toBe("Pin yếu (15%), nên sạc.");
    expect(screen.getByRole("button", { name: "Ngắt kết nối" })).toBeTruthy();
  });

  it.each([
    ["synced", "Đã đồng bộ lại theo khối thật."],
    ["unchanged", "Khối đã khớp, không cần đồng bộ."],
    ["busy", "Đang giải, đồng bộ sau khi xong."],
    ["failed", "Không đọc được khối."],
  ] as const)("lệch trạng thái: kết quả đồng bộ %s được nói bằng chữ", async (result, text) => {
    render(<SmartCubeBar {...base} status="connected" onResync={async () => result} />);
    fireEvent.click(screen.getByRole("button", { name: "Đồng bộ lại khối" }));
    expect((await screen.findByRole("status")).textContent).toBe(text);
  });

  it("mất kết nối: không còn ghi đã kết nối, nêu việc làm tiếp và kết nối lại được", () => {
    const onConnect = vi.fn();
    render(<SmartCubeBar {...base} status="lost" batteryPercent={null} onConnect={onConnect} />);
    expect(screen.queryByText(/đã kết nối/i)).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain("Bật khối và kết nối lại");
    fireEvent.click(screen.getByRole("button", { name: "Kết nối lại" }));
    expect(onConnect).toHaveBeenCalledWith("standard");
  });

  it("đang ghép: không bấm lần hai được", () => {
    render(<SmartCubeBar {...base} status="connecting" />);
    for (const button of screen.getAllByRole("button")) expect((button as HTMLButtonElement).disabled).toBe(true);
  });
});
