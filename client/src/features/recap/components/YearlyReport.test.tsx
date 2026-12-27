import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { YearlyReport } from "./YearlyReport";
import { downloadFile } from "@/lib/browserDownload";

vi.mock("@/lib/browserDownload", () => ({ downloadFile: vi.fn() }));

function seed() {
  const now = new Date();
  const year = now.getFullYear();
  const common = { eventId: "333", createdAt: now.getTime(), elapsedMs: 12_000, penalty: "none", inputKind: "scramble", input: "private scramble", inspectionMs: 0, moves: 0, note: "private note", tags: [], solution: "", phaseSplits: [] };
  const rows = [
    ...Array.from({ length: 10 }, (_, index) => ({ ...common, id: `new-${index}` })),
    { ...common, id: "prior", createdAt: new Date(year - 1, 0, 1).getTime() },
    { ...common, id: "unrelated", eventId: "222" },
    { ...common, id: "unknown", sessionId: "unknown" },
  ];
  const raw = JSON.stringify(rows);
  localStorage.setItem("cfop-solve-history-v1", raw);
  return raw;
}

beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); });
afterEach(cleanup);

describe("YearlyReport", () => {
  it("displays both current and prior periods and saves only aggregate CSV on explicit click", () => {
    const raw = seed();
    render(<LanguageProvider><YearlyReport /></LanguageProvider>);
    const region = screen.getByRole("region", { name: "Báo cáo luyện tập theo năm" });
    expect(within(region).getByText(/Năm đang diễn ra/)).toBeTruthy();
    expect(within(region).getByText(/Kỳ trước/)).toBeTruthy();
    expect(within(region).getAllByText("12s")).toHaveLength(3);
    expect(within(region).getByText(/Cần ít nhất 10 lượt hợp lệ/)).toBeTruthy();
    const progress = within(region).getByRole("region", { name: "Thay đổi theo từng nội dung" });
    expect(within(progress).getAllByText("Chưa đủ mẫu hoặc trung vị không dương")).toHaveLength(2);
    expect(within(progress).getByText(/Chỉ dùng phiên mặc định/)).toBeTruthy();
    const button = within(region).getByRole("button", { name: "Tải báo cáo CSV" });
    expect(downloadFile).not.toHaveBeenCalled();
    button.click();
    expect(downloadFile).toHaveBeenCalledOnce();
    const [name, mime, csv] = vi.mocked(downloadFile).mock.calls[0];
    expect(name).toBe(`cfop-yearly-${new Date().getFullYear()}-333.csv`);
    expect(mime).toContain("text/csv");
    expect(csv).toContain('"selected"');
    expect(csv).not.toContain("private");
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
  });

  it("shows an honest empty report and English labels", () => {
    localStorage.setItem("cfop-language", "en");
    render(<LanguageProvider><YearlyReport /></LanguageProvider>);
    const region = screen.getByRole("region", { name: "Annual practice report" });
    expect(within(region).getByText(/may not contain the entire year's history/)).toBeTruthy();
    expect(within(region).getAllByText(/At least 10 valid times/)).toHaveLength(2);
    expect(within(region).getByRole("button", { name: "Download CSV report" })).toBeTruthy();
  });
});
