import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WcaComparePage from "./WcaComparePage";

const mocks = vi.hoisted(() => ({
  compare: {
    data: undefined as unknown,
    isLoading: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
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
  it("shows empty state with link to rankings when IDs are missing", () => {
    render(<WcaComparePage />);

    expect(screen.getByText("Sẵn sàng so sánh đối đầu")).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: /Tra cứu WCA ID/ })[0],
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
