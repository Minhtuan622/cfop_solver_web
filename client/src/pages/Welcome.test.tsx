// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LanguageProvider } from "@/contexts/LanguageContext";
import Welcome from "./Welcome";
import { parseShareParams } from "@/features/puzzle-solver/lib/shareLink";
import { lessonsOfTrack } from "@/features/learn/lib/curriculum";

const dailyEvents: { mine: object | null }[] = [];

vi.mock("@/lib/trpc", () => ({
  useTRPC: () => ({
    cfopAccount: { me: { queryOptions: () => ({ queryKey: ["me"], queryFn: async () => null }) } },
    awards: { forAccount: { queryOptions: () => ({ queryKey: ["awards"], queryFn: async () => [], enabled: false }) } },
    daily: { today: { queryOptions: () => ({ queryKey: ["daily"], queryFn: async () => ({ events: dailyEvents }) }) } },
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
  beforeEach(() => {
    window.localStorage.clear();
    // jsdom 31.2 có matchMedia và cửa sổ mặc định 1024×768 nên mặt khối sẽ thành 4×4.
    // Các test dưới mặc định màn nhỏ (mặt 3×3); test màn rộng tự thay matchMedia.
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("có linh vật con giáp, chạm vào thì xem được cách nuôi", () => {
    renderWelcome();
    fireEvent.click(screen.getByRole("button", { name: /Xem Bé \S+/ }));
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("Cấp 1");
    expect(dialog.textContent).toContain("0/50 kinh nghiệm để lên cấp 2");
  });

  it("mặt khối có 9 ô, ô giữa dẫn người mới vào lộ trình, khi chưa có lượt giải thì giới thiệu 4 giai đoạn", () => {
    renderWelcome();
    const face = screen.getByRole("navigation", { name: "Khám phá" });
    expect(face.querySelectorAll("a")).toHaveLength(9);
    expect(screen.getByRole("link", { name: /Bắt đầu học/ }).getAttribute("href")).toBe("/learn");
    expect(screen.getByRole("link", { name: /Giải khối/ }).getAttribute("href")).toBe("/learn/solve");
    expect(screen.getByRole("link", { name: /Thư viện/ }).getAttribute("href")).toBe("/learn/catalog");
    expect(screen.getByText("Giải, luyện và đo tiến bộ Rubik của bạn")).toBeTruthy();
    for (const phase of ["Cross", "F2L", "OLL", "PLL"]) expect(screen.getByText(phase)).toBeTruthy();
  });

  it("offers a real pre-scrambled CFOP example without changing the existing solver link or experience", () => {
    renderWelcome();
    const link = screen.getByRole("link", { name: "Thử giải mẫu CFOP" });
    const url = new URL(link.getAttribute("href")!, "http://localhost");
    expect(url.pathname).toBe("/learn/solve");
    expect(parseShareParams(url.search)).toEqual({ kind: "cfop", scramble: "R U R' U' L2 D F2 U R2 B' L F'" });
    expect(screen.getByText(/Không cần Rubik thật/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Giải khối/ }).getAttribute("href")).toBe("/learn/solve");
    expect(localStorage.getItem("cfop-experience-v1")).toBeNull();
  });

  it("shows the first-time example in English too", () => {
    localStorage.setItem("cfop-language", "en");
    renderWelcome();
    expect(screen.getByRole("link", { name: "Try a sample CFOP solve" })).toBeTruthy();
    expect(screen.getByText(/No physical cube needed/)).toBeTruthy();
  });

  it("does not add the sample action when the visitor has completed a lesson", () => {
    localStorage.setItem("cfop-learn-progress-v1", JSON.stringify({ done: [lessonsOfTrack("333")[0]!.id], quizBest: 0 }));
    renderWelcome();
    expect(screen.queryByRole("link", { name: "Thử giải mẫu CFOP" })).toBeNull();
  });

  it("ô Hằng ngày cho biết hôm nay đã giải", async () => {
    dailyEvents.push({ mine: {} });
    renderWelcome();
    expect(await screen.findByRole("link", { name: /Hôm nay đã giải/ })).toBeTruthy();
    dailyEvents.length = 0;
  });

  it("đã bấm vài lượt mà chưa chọn đường nào thì ô giữa dẫn về Bấm giờ", () => {
    const solves = Array.from({ length: 5 }, (_, index) => ({ id: `s${index}`, createdAt: Date.now() - index * 1000, elapsedMs: 40_000, inspectionMs: 0, input: "R U", inputKind: "scramble", moves: 0, penalty: "OK", solution: "", note: "", tags: [], phaseSplits: [], eventId: "333" }));
    window.localStorage.setItem("cfop-solve-history-v1", JSON.stringify(solves));
    renderWelcome();
    expect(screen.getByRole("link", { name: /Luyện tiếp/ }).getAttribute("href")).toBe("/timer");
    expect(screen.queryByRole("link", { name: "Thử giải mẫu CFOP" })).toBeNull();
  });

  it("nhớ lựa chọn 'muốn nhanh hơn' và đưa Bấm giờ vào ô giữa", () => {
    renderWelcome();
    fireEvent.click(screen.getByRole("button", { name: "Mình muốn nhanh hơn" }));
    expect(window.localStorage.getItem("cfop-experience-v1")).toBe("fast");
    cleanup();
    renderWelcome();
    expect(screen.getByRole("link", { name: /Luyện tiếp/ }).getAttribute("href")).toBe("/timer");
    // Đã chọn rồi thì hai nút không còn chiếm chỗ trên trang, đổi lại trong nút Tùy chọn.
    expect(screen.queryByRole("button", { name: "Mình muốn nhanh hơn" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Thử giải mẫu CFOP" })).toBeNull();
  });

  it("đổi thứ tự 8 ô ngoài theo bố cục đã lưu, ô giữa giữ nguyên chỗ", () => {
    window.localStorage.setItem("cfop-layout-v1", JSON.stringify({ home: { order: ["/history", "/rooms"] } }));
    renderWelcome();
    const hrefs = Array.from(screen.getByRole("navigation", { name: "Khám phá" }).querySelectorAll("a")).map(link => link.getAttribute("href"));
    expect(hrefs).toHaveLength(9);
    expect(hrefs.slice(0, 2)).toEqual(["/history", "/rooms"]);
    expect(hrefs[4]).toBe("/learn");
  });

  it("màn đủ rộng thì mặt 4×4 có 16 ô, ô Học tiếp ở vị trí 5 và có thêm Thư viện, Hồ sơ", () => {
    const matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined });
    vi.stubGlobal("matchMedia", matchMedia);
    try {
      renderWelcome();
      const hrefs = Array.from(screen.getByRole("navigation", { name: "Khám phá" }).querySelectorAll("a")).map(link => link.getAttribute("href"));
      expect(hrefs).toHaveLength(16);
      // Mỗi ô một đích.
      expect(new Set(hrefs).size).toBe(16);
      expect(hrefs[5]).toBe("/learn");
      expect(hrefs).toContain("/learn/catalog");
      expect(hrefs).toContain("/profile");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("ẩn phần thống kê khi tắt trong bố cục", () => {
    window.localStorage.setItem("cfop-layout-v1", JSON.stringify({ home: { overrides: { stats: false } } }));
    renderWelcome();
    expect(screen.queryByText("PLL")).toBeNull();
  });

  it("mở hộp bố cục từ nút Tùy chọn", async () => {
    renderWelcome();
    fireEvent.click(screen.getByRole("button", { name: "Tùy chọn" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Bố cục/ }));
    expect(await screen.findByRole("switch", { name: "Thống kê và 4 giai đoạn" })).toBeTruthy();
  });
});
