// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LanguageProvider } from "@/contexts/LanguageContext";
import Welcome from "./Welcome";

vi.mock("@/lib/trpc", () => ({
  useTRPC: () => ({
    cfopAccount: { me: { queryOptions: () => ({ queryKey: ["me"], queryFn: async () => null }) } },
  }),
}));

function renderWelcome() {
  const { hook } = memoryLocation({ path: "/" });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <LanguageProvider>
        <Router hook={hook}>
          <Welcome />
        </Router>
      </LanguageProvider>
    </QueryClientProvider>
  );
}

describe("trang chủ", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  it("mặt khối có 9 ô, ô giữa dẫn người mới vào lộ trình, khi chưa có lượt giải thì giới thiệu 4 giai đoạn", () => {
    renderWelcome();
    const face = screen.getByRole("navigation", { name: "Khám phá" });
    expect(face.querySelectorAll("a")).toHaveLength(9);
    expect(screen.getByRole("link", { name: /Học tiếp/ }).getAttribute("href")).toBe("/learn");
    expect(screen.getByRole("link", { name: /Giải khối/ }).getAttribute("href")).toBe("/learn/solve");
    for (const phase of ["Cross", "F2L", "OLL", "PLL"]) expect(screen.getByText(phase)).toBeTruthy();
  });

  it("nhớ lựa chọn 'muốn nhanh hơn' và đưa Bấm giờ vào ô giữa", () => {
    renderWelcome();
    fireEvent.click(screen.getByRole("button", { name: "Mình muốn nhanh hơn" }));
    expect(window.localStorage.getItem("cfop-experience-v1")).toBe("fast");
    cleanup();
    renderWelcome();
    expect(screen.getByRole("link", { name: /Luyện tiếp/ }).getAttribute("href")).toBe("/timer");
    expect(screen.getByRole("button", { name: "Mình muốn nhanh hơn" }).getAttribute("aria-pressed")).toBe("true");
  });
});
