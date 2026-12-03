// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { fireEvent, screen, waitFor } from "@testing-library/dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
    cfopAccount: { me: { useQuery: () => ({ data: null, isLoading: false }) } },
    push: {
      config: { useQuery: () => ({ data: { enabled: false, publicKey: null }, isLoading: false }) },
      subscribe: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
      subscribeNative: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
      sync: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
      unsubscribe: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
      dailyStatus: { useQuery: () => ({ data: undefined }) },
      setDaily: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
    },
    useUtils: () => ({ push: { dailyStatus: { invalidate: vi.fn() } } }),
  },));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));;

import { LanguageProvider } from "@/contexts/LanguageContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import Settings from "./Settings";

describe("Settings cuber solution choices", () => {
  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(window, "matchMedia", { writable: true, value: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }) });
    localStorage.setItem("cfop-app-solver-settings-v1", JSON.stringify({ crossColor: "U", opening: "xxcross", openingDepth: 8, openingFindResult: false, lastLayer: "auto", excludedSlots: [] }));
  });

  it("shows the direct tier preference and changes its current value", () => {
    render(<LanguageProvider><ThemeProvider><Settings /></ThemeProvider></LanguageProvider>);
    const toggle = screen.getByRole("switch", { name: /Ưu tiên mở đầu trực tiếp đúng mức/ });
    expect((toggle as HTMLInputElement).checked).toBe(false);
    fireEvent.click(toggle);
    expect((toggle as HTMLInputElement).checked).toBe(true);
  });

  it("shows and autosaves the direct node budget", async () => {
    render(<LanguageProvider><ThemeProvider><Settings /></ThemeProvider></LanguageProvider>);
    const threshold = screen.getAllByRole("slider", { name: /Ngân sách nút cho mở đầu trực tiếp/ }).at(-1) as HTMLInputElement;
    expect(threshold.value).toBe("5000");
    fireEvent.change(threshold, { target: { value: "12500" } });
    expect(threshold.value).toBe("12500");
    await waitFor(() => expect(JSON.parse(localStorage.getItem("cfop-app-solver-settings-v1") ?? "{}").directNodeBudget).toBe(12500), { timeout: 900 });
  });
});
