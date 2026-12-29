import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WcaComparePage, { sideNames } from "./WcaComparePage";

const mocks = vi.hoisted(() => ({
  compare: {
    data: undefined as unknown,
    isLoading: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
  person: (_input: { wcaId: string }): unknown => ({}),
}));

vi.mock("wouter", () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/trpc", async () =>
  (await import("@/test/trpcMock")).trpcModule({
    wca: {
      compare: { useQuery: () => mocks.compare },
      person: { useQuery: (input: { wcaId: string }) => mocks.person(input) },
    },
  }),
);
vi.mock("@tanstack/react-query", async importOriginal =>
  (await import("@/test/trpcMock")).reactQueryModule(
    await importOriginal<typeof import("@tanstack/react-query")>(),
  ),
);

function sampleComparison() {
  return {
    a: {
      wcaId: "2016ABCD01",
      name: "Nguyen Van An",
      countryIso2: "VN",
      countryName: "Vietnam",
      avatarUrl: null,
      competitionCount: 18,
      medals: { gold: 4, silver: 3, bronze: 2, total: 9 },
      records: { total: 2 },
    },
    b: {
      wcaId: "2018EFGH02",
      name: "Tran Thi Binh",
      countryIso2: "VN",
      countryName: "Vietnam",
      avatarUrl: null,
      competitionCount: 12,
      medals: { gold: 1, silver: 2, bronze: 3, total: 6 },
      records: { total: 0 },
    },
    events: [
      {
        eventId: "333",
        single: { a: 625, b: 710 },
        average: { a: 790, b: 765 },
      },
      {
        eventId: "222",
        single: { a: 180, b: 205 },
        average: { a: 260, b: 290 },
      },
    ],
    headToHead: {
      rounds: 5,
      aWins: 3,
      bWins: 1,
      ties: 1,
      competitions: 2,
      byEvent: [{ eventId: "333", rounds: 5, aWins: 3, bWins: 1 }],
      recent: [
        {
          competitionId: "VietnamChampionship2026",
          eventId: "333",
          roundTypeId: "f",
          aPos: 2,
          bPos: 5,
        },
      ],
    },
  };
}

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/wca/compare");
});

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/wca/compare");
  mocks.compare = {
    data: undefined,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  };
});

describe("WcaComparePage", () => {
  const open = (a: string, b: string) => window.history.replaceState(null, "", `/wca/compare?a=${a}&b=${b}`);

  it("tóm tắt huy chương nằm trong dd và đọc đủ từng loại", () => {
    open("2016ABCD01", "2018EFGH02");
    mocks.compare.data = sampleComparison();
    const { container } = render(<WcaComparePage />);
    for (const group of container.querySelectorAll("dl > div"))
      expect([...group.children].map(child => child.tagName)).toEqual(["DT", "DD"]);
    expect(screen.getByText("4 vàng, 3 bạc, 2 đồng")).toBeInTheDocument();
  });

  it("mỗi môn nhắc lại tên hai bên và nói bên nào tốt hơn, bằng hay thiếu kết quả", () => {
    open("2016ABCD01", "2018EFGH02");
    const sample = sampleComparison();
    sample.events = [{ eventId: "333", single: { a: 625, b: 625 }, average: { a: 790, b: null as unknown as number } }];
    mocks.compare.data = sample;
    render(<WcaComparePage />);
    const card = screen.getAllByRole("listitem").find(item => item.textContent?.includes("6.25"))!;
    expect(card).toHaveTextContent("Nguyen An");
    expect(card).toHaveTextContent("Tran Binh");
    expect(card).toHaveTextContent("6.25 Bằng nhau");
    expect(card).toHaveTextContent("7.90 Tốt hơn");
    expect(card).toHaveTextContent("Chưa có kết quả");
  });

  it("ID không tồn tại thì báo ngay tại ô đó, ô kia giữ nguyên", () => {
    open("2016ABCD01", "2018EFGH02");
    const missing = { data: { code: "NOT_FOUND" } };
    mocks.compare = { ...mocks.compare, isError: true, error: missing };
    mocks.person = input => (input.wcaId === "2018EFGH02" ? { isError: true, error: missing } : { data: {} });
    render(<WcaComparePage />);
    expect(screen.getByRole("alert")).toHaveTextContent("WCA không có người nào mang ID này");
    expect(screen.getByLabelText("WCA ID người B")).toHaveAccessibleDescription(/WCA không có người nào/);
    expect(screen.getByLabelText("WCA ID người A")).not.toHaveAttribute("aria-invalid");
    expect(screen.getByLabelText("WCA ID người A")).toHaveValue("2016ABCD01");
  });

  it("hai ô cùng một ID hoặc đường dẫn có ID sai thì nói rõ ở ô B", () => {
    open("2016ABCD01", "2016ABCD01");
    const { unmount } = render(<WcaComparePage />);
    expect(screen.getByRole("alert")).toHaveTextContent("Hai ô đang cùng một WCA ID");
    unmount();
    open("2016ABCD01", "SAI");
    render(<WcaComparePage />);
    expect(screen.getByLabelText("WCA ID người B")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("WCA ID người A")).not.toHaveAttribute("aria-invalid");
  });

  it("hai người trùng tên rút gọn thì dùng nhãn phân biệt được", () => {
    expect(sideNames({ name: "Nguyen Van An", wcaId: "2016AAAA01" }, { name: "Nguyen Thi An", wcaId: "2018BBBB02" })).toEqual({ a: "Nguyen Van An", b: "Nguyen Thi An" });
    expect(sideNames({ name: "Nguyen An", wcaId: "2016AAAA01" }, { name: "Nguyen An", wcaId: "2018BBBB02" }).b).toContain("2018BBBB02");
  });

  it("links to rankings to look up IDs", () => {
    render(<WcaComparePage />);

    expect(
      screen.getByRole("link", { name: /Tra cứu WCA ID/ }),
    ).toHaveAttribute("href", "/wca?tab=rankings");
  });

  it("shows validation error when submitting invalid WCA IDs", () => {
    render(<WcaComparePage />);

    fireEvent.change(screen.getByLabelText("WCA ID người A"), {
      target: { value: "INVALID" },
    });
    fireEvent.click(screen.getByRole("button", { name: "So sánh" }));

    expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByLabelText("WCA ID người A")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("swaps A and B inputs and updates URL when comparing", () => {
    window.history.replaceState(
      null,
      "",
      "/wca/compare?a=2016ABCD01&b=2018EFGH02",
    );
    mocks.compare.data = sampleComparison();
    render(<WcaComparePage />);

    fireEvent.click(screen.getByRole("button", { name: "Đổi vị trí A và B" }));

    expect(screen.getByLabelText("WCA ID người A")).toHaveValue("2018EFGH02");
    expect(screen.getByLabelText("WCA ID người B")).toHaveValue("2016ABCD01");
    expect(window.location.search).toBe("?a=2018EFGH02&b=2016ABCD01");
  });

  it("renders player cards, H2H breakdown, recent rounds, and PR summary", () => {
    window.history.replaceState(
      null,
      "",
      "/wca/compare?a=2016ABCD01&b=2018EFGH02",
    );
    mocks.compare.data = sampleComparison();
    render(<WcaComparePage />);

    expect(screen.getByText("Nguyen Van An")).toBeInTheDocument();
    expect(screen.getByText("Tran Thi Binh")).toBeInTheDocument();
    expect(screen.getByText("4V · 3B · 2Đ")).toBeInTheDocument();
    expect(screen.getByText("Dẫn trước")).toBeInTheDocument();

    // Recent shared round surfaced from backend response
    expect(screen.getByText("Các vòng gặp nhau gần đây")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /VietnamChampionship2026/ }),
    ).toHaveAttribute("href", "/wca/competitions/VietnamChampionship2026");

    // PR lead summary
    expect(screen.getByText("Nguyen An: 2 đơn · 1 TB")).toBeInTheDocument();
    expect(screen.getByText("Tran Binh: 0 đơn · 1 TB")).toBeInTheDocument();
  });
});
