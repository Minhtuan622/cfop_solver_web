// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { LanguageProvider } from "@/contexts/LanguageContext";
import Welcome from "./Welcome";

function renderWelcome() {
  const { hook } = memoryLocation({ path: "/" });
  return render(
    <LanguageProvider>
      <Router hook={hook}>
        <Welcome />
      </Router>
    </LanguageProvider>
  );
}

describe("trang chủ", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  it("mặc định dẫn người mới vào bộ giải và có đủ 4 giai đoạn CFOP", () => {
    renderWelcome();
    expect(screen.getByRole("link", { name: "Giải khối của tôi" }).getAttribute("href")).toBe("/learn/solve");
    for (const phase of ["Cross", "F2L", "OLL", "PLL"]) expect(screen.getByText(phase)).toBeTruthy();
  });

  it("nhớ lựa chọn 'muốn nhanh hơn' và đưa Bấm giờ lên làm hành động chính", () => {
    renderWelcome();
    fireEvent.click(screen.getByRole("link", { name: /Mình đã giải được/ }));
    expect(window.localStorage.getItem("cfop-experience-v1")).toBe("fast");
    cleanup();
    renderWelcome();
    expect(screen.getByRole("link", { name: "Bấm giờ ngay" }).className).toContain("bg-primary");
    expect(screen.getByText("Lựa chọn của bạn")).toBeTruthy();
  });
});
