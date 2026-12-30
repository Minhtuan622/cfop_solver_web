// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { fireEvent, screen, within } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { TimerFocusStats, TimerRecentContent, TimerPhaseStrip, RECENT_SOLVES, type TimerRecentProps } from "./TimerRecentPanel";

const solve = (id: string, elapsedMs: number, extra: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id,
  createdAt: Date.now(),
  eventId: "333",
  input: `R U ${id}`,
  inputKind: "scramble",
  elapsedMs,
  inspectionMs: 0,
  penalty: "none",
  solution: "",
  moves: 0,
  note: "",
  tags: [],
  phaseSplits: [],
  ...extra,
});

const base = (overrides: Partial<TimerRecentProps> = {}): TimerRecentProps => ({
  entries: [solve("a", 12_340), solve("b", 15_000, { penalty: "+2" })],
  isMultiBlind: false,
  pb: 11_000,
  averages: { ao5: 13_000, ao12: undefined, ao50: undefined, ao100: undefined } as TimerRecentProps["averages"],
  formatMetric: value => (value === undefined ? "—" : value === null ? "DNF" : `${(value / 1000).toFixed(2)}`),
  digest: { streak: 3, todayCount: 2 },
  onSelectMetric: vi.fn(),
  onPenalty: vi.fn(),
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  ...overrides,
});

const view = (props: TimerRecentProps) =>
  render(<LanguageProvider><TimerRecentContent {...props} /></LanguageProvider>);

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("TimerRecentContent", () => {
  it("hiện PB, Ao5, Ao12 bấm được và chỉ bật chỗ đã có số", () => {
    localStorage.setItem("cfop-language", "vi");
    const props = base();
    view(props);
    fireEvent.click(screen.getByRole("button", { name: /PB/ }));
    expect(props.onSelectMetric).toHaveBeenCalledWith("pb");
    expect(screen.getByRole("button", { name: /AO5/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: /AO12/ })).toBeDisabled();
    expect(screen.getByText("Chuỗi 3 ngày · Hôm nay · 2 lượt giải")).toBeInTheDocument();
  });

  it("liệt kê lượt gần đây, giới hạn RECENT_SOLVES, không có nút sang Kết quả", () => {
    localStorage.setItem("cfop-language", "vi");
    const many = Array.from({ length: RECENT_SOLVES + 4 }, (_, index) => solve(`s${index}`, 10_000 + index * 100));
    view(base({ entries: many }));
    expect(screen.getAllByRole("listitem")).toHaveLength(RECENT_SOLVES);
    expect(screen.queryByRole("link", { name: /Kết quả/ })).toBeNull();
    // T06: lượt cũ hơn vẫn tới được ngay trong bảng này.
    fireEvent.click(screen.getByRole("button", { name: "Xem thêm" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(many.length);
    expect(screen.queryByRole("button", { name: "Xem thêm" })).toBeNull();
  });

  it("menu ⋯ của dòng gọi đúng thao tác +2, DNF, sửa, xóa", () => {
    localStorage.setItem("cfop-language", "vi");
    const props = base();
    view(props);
    const first = screen.getAllByRole("listitem")[0]!;
    const open = () => fireEvent.keyDown(within(first).getByLabelText(/^Tùy chọn lượt giải 00:12\.34 · /), { key: "Enter" });
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "DNF" }));
    expect(props.onPenalty).toHaveBeenCalledWith(props.entries[0], "DNF");
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Chỉnh sửa lượt" }));
    expect(props.onEdit).toHaveBeenCalledWith(props.entries[0]);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Xóa lượt giải" }));
    expect(props.onDelete).toHaveBeenCalledWith(props.entries[0]);
  });

  it("chưa có lượt nào thì hiện câu rỗng, Multi-BLD chỉ có một ô điểm", () => {
    localStorage.setItem("cfop-language", "vi");
    view(base({ entries: [], isMultiBlind: true, pb: undefined }));
    expect(screen.getByText("Chưa có lượt giải nào cho nội dung thi đấu này.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /AO5/ })).not.toBeInTheDocument();
  });
});

describe("mốc phá kỷ lục ao5 ở màn bấm giờ", () => {
  const stats = (entries: SolveHistoryEntry[], isMultiBlind = false) =>
    render(
      <LanguageProvider>
        <TimerFocusStats
          isMultiBlind={isMultiBlind}
          pb={11_000}
          averages={{ ao5: 13_000, ao12: undefined, ao50: undefined, ao100: undefined } as TimerRecentProps["averages"]}
          count={entries.length}
          formatMetric={value => (value === undefined || value === null ? "—" : `${(value / 1000).toFixed(2)}`)}
          onSelectMetric={vi.fn()}
          entries={entries}
        />
      </LanguageProvider>,
    );
  // Mới nhất trước: bốn lượt gần nhất 15, 13, 12, 11; kỷ lục ao5 = 13.00 từ 5 lượt cũ (11..15).
  const entries = [15_000, 13_000, 12_000, 11_000, 15_000, 14_000, 13_000, 12_000, 11_000].map((ms, index) => solve(`m${index}`, ms));

  it("hiện mốc lượt kế cần đạt dưới Ao5", () => {
    stats(entries);
    expect(screen.getByText("Dưới 13.99 là PB")).toBeInTheDocument();
  });

  it("từ một phút trở lên thì dùng câu ngắn để không xuống dòng trên điện thoại", () => {
    stats(entries.map(entry => ({ ...entry, elapsedMs: entry.elapsedMs + 120_000 })));
    expect(screen.getByText("PB < 02:13.99")).toBeInTheDocument();
    expect(screen.queryByText(/^Dưới/)).toBeNull();
  });

  it("không hiện với nhiều khối bịt mắt hay khi chưa đủ 5 lượt", () => {
    stats(entries, true);
    expect(screen.queryByText(/là PB/)).toBeNull();
    cleanup();
    stats(entries.slice(0, 4));
    expect(screen.queryByText(/là PB/)).toBeNull();
  });

  it("hiện cả mốc ao12 khi đủ 12 lượt", () => {
    const many = [10_000, ...Array.from({ length: 10 }, () => 11_000), ...Array.from({ length: 12 }, () => 12_000)].map((ms, index) => solve(`q${index}`, ms));
    stats(many);
    const ao12 = screen.getByText("Ao12").closest("button") as HTMLElement;
    expect(within(ao12).getByText("Dưới 10.95 là PB")).toBeInTheDocument();
  });
});



it("labels valid video endpoints and hides invalid ones while preserving ordinary phase strips", () => {
  localStorage.setItem("cfop-language", "en");
  const video = solve("video", 1800, {
    source: "video", input: "R U", solution: "U' R L' R' L R'", moves: 6,
    moveTimes: [100, 400, 400, 600, 600, 800],
    phaseSplits: [
      { phase: "Cross", elapsedMs: 100, markedAtMs: 100 }, { phase: "F2L", elapsedMs: 0, markedAtMs: 100 },
      { phase: "OLL", elapsedMs: 0, markedAtMs: 100 }, { phase: "PLL", elapsedMs: 700, markedAtMs: 800 },
    ],
  });
  const content = (entry: SolveHistoryEntry) => <LanguageProvider><TimerPhaseStrip entry={entry} /></LanguageProvider>;
  const page = render(content(video));
  expect(screen.getByText("Estimated phase endpoint times")).toBeInTheDocument();
  expect(screen.getByText("Cross")).toBeInTheDocument();
  expect(screen.getByText("0.10")).toBeInTheDocument();
  expect(screen.getByText("PLL")).toBeInTheDocument();
  expect(screen.getByText("0.70")).toBeInTheDocument();
  page.rerender(content({ ...video, moveTimes: undefined }));
  expect(screen.queryByText("Cross")).toBeNull();
  expect(screen.queryByText("PLL")).toBeNull();
  for (const source of ["smartcube", undefined] as const) {
    page.rerender(content({ ...video, source }));
    expect(screen.getByText("Cross")).toBeInTheDocument();
    expect(screen.getByText("0.70")).toBeInTheDocument();
    expect(screen.queryByText("Estimated phase endpoint times")).toBeNull();
  }
});
