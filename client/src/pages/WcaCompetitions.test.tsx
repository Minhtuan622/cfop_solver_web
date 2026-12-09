import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WcaCompetitions from "./WcaCompetitions";

const mocks = vi.hoisted(() => ({
  countries: { data: undefined as unknown, isLoading: false },
  competitions: {
    data: undefined as unknown,
    isLoading: false,
    isError: false,
    isFetching: false,
    error: null as unknown,
  },
}));

vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
    wca: {
      countries: { useQuery: () => mocks.countries },
      competitions: { useQuery: () => mocks.competitions },
    },
  },));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));;

function competition(overrides: Record<string, unknown> = {}) {
  return {
    id: "1",
    name: "Hungarian Open 2026",
    startDate: "2026-10-23",
    endDate: "2026-10-26",
    countryName: "Hungary",
    countryIso2: "HU",
    cityName: "Budapest",
    venueName: "[BOK Hall](https://bok.hu)",
    status: "approved",
    website: null,
    wcaUrl: "https://www.worldcubeassociation.org/competitions/1",
    eventIds: ["333", "222"],
    ...overrides,
  };
}

afterEach(() => cleanup());
beforeEach(() => {
  localStorage.clear();
  mocks.countries = { data: [{ id: "1", name: "Hungary", iso2: "HU" }], isLoading: false };
  mocks.competitions = { data: undefined, isLoading: false, isError: false, isFetching: false, error: null };
});

describe("the WCA competition calendar", () => {
  it("gathers the competitions under the month they start in", () => {
    mocks.competitions.data = [
      competition(),
      competition({ id: "2", name: "Berlin Open", startDate: "2026-11-06", endDate: "2026-11-08", cityName: "Berlin", countryName: "Germany", countryIso2: "DE" }),
    ];

    render(<WcaCompetitions />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const months = screen.getAllByRole("heading", { level: 2 }).filter((heading) => /2026/.test(heading.textContent ?? ""));
    expect(months).toHaveLength(2);
    expect(months[0]).toHaveAccessibleName(/2026/);
    expect(months[1]).toHaveAccessibleName(/2026/);
    expect(screen.getByRole("link", { name: /Hungarian Open 2026/ })).toHaveAttribute(
      "href",
      "https://www.worldcubeassociation.org/competitions/1",
    );
  });

  it("shows the venue as a link instead of the raw markdown the feed writes", () => {
    mocks.competitions.data = [competition()];

    render(<WcaCompetitions />);

    expect(screen.queryByText(/\[BOK Hall\]/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "BOK Hall" })).toHaveAttribute("href", "https://bok.hu");
  });

  it("finds a competition by what the visitor types", () => {
    mocks.competitions.data = [competition(), competition({ id: "2", name: "Berlin Open", cityName: "Berlin" })];

    render(<WcaCompetitions />);
    expect(screen.getAllByRole("link", { name: /Open/ })).toHaveLength(2);

    fireEvent.change(screen.getByLabelText("Tìm giải"), { target: { value: "berlin" } });

    expect(screen.getAllByRole("link", { name: /Open/ })).toHaveLength(1);
  });

  it("offers a way out when the search finds nothing", () => {
    mocks.competitions.data = [competition()];

    render(<WcaCompetitions />);
    fireEvent.change(screen.getByLabelText("Tìm giải"), { target: { value: "nothing here" } });

    expect(screen.getByText("Không tìm thấy giải nào khớp với từ khoá.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Xoá tìm kiếm" }));
    expect(screen.getByRole("link", { name: /Hungarian Open 2026/ })).toBeInTheDocument();
  });

  it("tells the visitor when the period holds no competition at all", () => {
    mocks.competitions.data = [];

    render(<WcaCompetitions />);

    expect(screen.getByText(/Chưa có giải WCA phù hợp/)).toBeInTheDocument();
  });

  it("keeps records out of the calendar tab and offers them as a tab", () => {
    render(<WcaCompetitions />);

    expect(screen.queryByRole("heading", { name: "Kỷ lục thế giới hiện tại" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Xem \d+ kỷ lục/ })).toBeNull();
    expect(screen.getByRole("tab", { name: "Kỷ lục" })).toBeInTheDocument();
  });
});

describe("WCA layout customisation", () => {
  const setLayout = (value: unknown) => localStorage.setItem("cfop-layout-v1", JSON.stringify({ wca: value }));
  const tabNames = () => screen.getAllByRole("tab").map(tab => tab.id);

  it("shows every tab in the default order", () => {
    render(<WcaCompetitions />);
    expect(tabNames()).toEqual(["calendar", "live", "records", "rankings", "mine", "nearby", "people", "community"].map(id => `wca-tab-${id}`));
  });

  it("hides tabs the user switched off and follows the saved order", () => {
    setLayout({ preset: "balanced", overrides: { live: false, records: false, rankings: false, nearby: false }, order: ["calendar", "community", "mine", "people"] });
    render(<WcaCompetitions />);
    expect(tabNames()).toEqual(["calendar", "community", "mine", "people"].map(id => `wca-tab-${id}`));
  });

  it("falls back to all tabs if every one was hidden", () => {
    setLayout({ preset: "balanced", overrides: { calendar: false, live: false, records: false, rankings: false, mine: false, nearby: false, people: false, community: false } });
    render(<WcaCompetitions />);
    expect(tabNames()).toHaveLength(8);
  });
});

describe("WCA tabs: custom layout", () => {
  it("shows tabs in the saved order and leaves hidden ones out", () => {
    localStorage.setItem(
      "cfop-layout-v1",
      JSON.stringify({ wca: { preset: "balanced", overrides: { live: false, people: false }, order: ["calendar", "community", "records"] } })
    );
    render(<WcaCompetitions />);
    const ids = screen.getAllByRole("tab").map(tab => tab.id.replace("wca-tab-", ""));
    expect(ids).toEqual(["calendar", "community", "records", "rankings", "mine", "nearby"]);
    expect(screen.getByRole("tab", { name: /Lịch giải|Calendar/ })).toHaveAttribute("aria-selected", "true");
  });

  it("shows every tab when the user hid them all", () => {
    const all = ["calendar", "live", "records", "rankings", "mine", "nearby", "people", "community"];
    localStorage.setItem("cfop-layout-v1", JSON.stringify({ wca: { preset: "balanced", overrides: Object.fromEntries(all.map(id => [id, false])), order: [] } }));
    render(<WcaCompetitions />);
    expect(screen.getAllByRole("tab")).toHaveLength(all.length);
  });
});
