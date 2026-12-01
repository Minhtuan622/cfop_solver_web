// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { fireEvent, screen, within } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { WrEntry } from "../lib/wrReconstructions";
import { WrReconstructionDialog } from "./WrReconstructionDialog";
import { RecordsTable } from "./RecordsTable";
import { WR_RECONSTRUCTIONS } from "../lib/wrReconstructions.data";

const single: WrEntry = {
  eventId: "333",
  kind: "single",
  valueCs: 276,
  holder: { name: "Người Giữ Kỷ Lục", wcaId: "2020TEST01" },
  competition: { id: "TestOpen2026", name: "Test Open 2026", date: "2026-02-08" },
  attempts: [
    {
      n: 1,
      timeCs: 276,
      scramble: "L B R2 B'",
      scrambleSource: "reco",
      solution: "x' // inspection\nr' U F // cross",
      source: { name: "reco.nz", url: "https://reco.nz/solve/12564", by: "Stewy", videoId: "vid123" },
    },
  ],
};

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("WrReconstructionDialog", () => {
  it("hiện người giữ, scramble, lời giải, nguồn và link giải thử/xem lại", () => {
    localStorage.setItem("cfop-language", "vi");
    const writeText = vi.fn();
    Object.assign(navigator, { clipboard: { writeText } });
    render(
      <LanguageProvider>
        <WrReconstructionDialog eventId="333" eventName="3×3×3" entries={[single]} open onOpenChange={() => undefined} />
      </LanguageProvider>
    );
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Người Giữ Kỷ Lục")).toBeInTheDocument();
    expect(within(dialog).getByText("L B R2 B'")).toBeInTheDocument();
    // Lời giải tách thành từng giai đoạn riêng, không còn nguyên dòng `nước đi // chú thích`.
    const steps = within(within(dialog).getByRole("list", { name: /Lời giải|Solution/ })).getAllByRole("listitem");
    expect(steps).toHaveLength(2);
    expect(steps[0]!.textContent).toContain("inspection");
    expect(steps[0]!.textContent).toContain("x'");
    expect(steps[1]!.textContent).toContain("cross");
    expect(steps[1]!.textContent).toContain("r' U F");
    expect(within(dialog).getAllByRole("link", { name: "reco.nz" }).map(link => link.getAttribute("href"))).toContain("https://reco.nz/solve/12564");
    expect(within(dialog).getByRole("link", { name: "Xem video" })).toHaveAttribute("href", "https://www.youtube.com/watch?v=vid123");
    expect(within(dialog).getByRole("link", { name: /Giải thử scramble này/ }).getAttribute("href")).toContain("/timer?");
    expect(within(dialog).getByRole("link", { name: /Xem lại 3D/ }).getAttribute("href")).toContain("/replay?");
    fireEvent.click(within(dialog).getByRole("button", { name: "Sao chép Scramble · theo reco.nz" }));
    expect(writeText).toHaveBeenCalledWith("L B R2 B'");
  });

  it("lượt chưa có lời giải thì nói rõ, không bịa", () => {
    localStorage.setItem("cfop-language", "vi");
    const noSolution: WrEntry = { ...single, attempts: [{ n: 1, timeCs: 276, scramble: "R U", scrambleSource: "wca" }] };
    render(
      <LanguageProvider>
        <WrReconstructionDialog eventId="333" eventName="3×3×3" entries={[noSolution]} open onOpenChange={() => undefined} />
      </LanguageProvider>
    );
    expect(screen.getByText(/Chưa có lời giải dựng lại/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Xem lại 3D/ })).not.toBeInTheDocument();
  });
});

describe("RecordsTable với scramble và lời giải của kỷ lục", () => {
  const current = WR_RECONSTRUCTIONS.find(entry => entry.eventId === "333" && entry.kind === "single")!;
  const rows = (single: number) => [{ eventId: "333", single, average: null }];

  it("hiện nút ở thẻ kỷ lục thế giới còn khớp dữ liệu", () => {
    localStorage.setItem("cfop-language", "vi");
    render(
      <LanguageProvider>
        <RecordsTable rows={rows(current.valueCs)} world={rows(current.valueCs)} isWorld ownBests={{}} />
      </LanguageProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: "Scramble & lời giải" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("ẩn khi kỷ lục đã bị phá hoặc đang xem châu lục, quốc gia", () => {
    localStorage.setItem("cfop-language", "vi");
    const { rerender } = render(
      <LanguageProvider>
        <RecordsTable rows={rows(current.valueCs - 1)} world={rows(current.valueCs - 1)} isWorld ownBests={{}} />
      </LanguageProvider>
    );
    expect(screen.queryByRole("button", { name: "Scramble & lời giải" })).not.toBeInTheDocument();
    rerender(
      <LanguageProvider>
        <RecordsTable rows={rows(current.valueCs)} world={rows(current.valueCs)} isWorld={false} ownBests={{}} />
      </LanguageProvider>
    );
    expect(screen.queryByRole("button", { name: "Scramble & lời giải" })).not.toBeInTheDocument();
  });
});
