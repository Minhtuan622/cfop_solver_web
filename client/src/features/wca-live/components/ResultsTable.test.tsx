// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { WcaLiveRoundResults, WcaLiveRow } from "@shared/wcaLive";
import { ResultsTable } from "./ResultsTable";

const an: WcaLiveRow = {
  position: 1, name: "Nguyễn Minh Anh", wcaId: "2020ANHN01", countryIso2: "VN",
  attempts: [{ text: "6.90", mark: "best" }, { text: "DNF", mark: "worst" }, { text: "8.10", mark: null }, { text: "8.30", mark: null }, { text: null, mark: null }],
  average: "8.40", best: "6.90", singleRecord: "NR", averageRecord: null, advancing: true, advancingQuestionable: false,
};
const binh: WcaLiveRow = { ...an, position: 2, name: "Trần Bình", wcaId: "2020BINH01", singleRecord: null, advancing: false };
const data = (rows: WcaLiveRow[]): WcaLiveRoundResults => ({ roundId: "r1", attemptCount: 5, sortBy: "average", rows, updatedAt: "" });
const view = (rows: WcaLiveRow[]) => <LanguageProvider><ResultsTable data={data(rows)} eventId="333" /></LanguageProvider>;

function screenWidth(phone: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: phone && query.includes("39.9375rem"), media: query, addEventListener() {}, removeEventListener() {} }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ResultsTable trên điện thoại", () => {
  it("mỗi hàng có một nút mở từng lượt bằng chữ, đóng thì focus về đúng nút", async () => {
    screenWidth(true);
    render(view([an, binh]));
    const button = screen.getByRole("button", { name: "Xem lượt của Nguyễn Minh Anh, hạng 1" });
    button.focus();
    fireEvent.click(button);
    const sheet = screen.getByRole("dialog", { name: "Nguyễn Minh Anh" });
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(within(sheet).getByText("Nhanh nhất, không tính vào trung bình")).toBeInTheDocument();
    expect(within(sheet).getByText("Không hoàn thành, không tính vào trung bình")).toBeInTheDocument();
    expect(within(sheet).getByText("Kỷ lục quốc gia")).toBeInTheDocument();
    expect(within(sheet).getByText("Vào vòng sau")).toBeInTheDocument();
    fireEvent.keyDown(sheet, { key: "Escape" });
    await waitFor(() => expect(button).toHaveFocus());
  });

  it("chạm vào ô kết quả cũng mở, và đổi hạng khi đang xem thì vẫn đúng người", async () => {
    screenWidth(true);
    const { rerender } = render(view([an, binh]));
    fireEvent.click(screen.getAllByRole("row")[1]!.lastElementChild!);
    rerender(view([{ ...binh, position: 1 }, { ...an, position: 2 }]));
    const sheet = screen.getByRole("dialog", { name: "Nguyễn Minh Anh" });
    expect(within(sheet).getByText("2")).toBeInTheDocument();
    rerender(view([{ ...binh, position: 1 }]));
    expect(within(screen.getByRole("dialog", { name: "Nguyễn Minh Anh" })).getByRole("status")).toHaveTextContent("không còn trong kết quả mới nhất");
  });

  it("từ 640px không thêm nút vì các lượt đã hiện sẵn", () => {
    screenWidth(false);
    render(view([an, binh]));
    expect(within(screen.getByRole("table")).queryByRole("button")).toBeNull();
    expect(screen.getAllByText("8.10")).toHaveLength(2);
  });
});
