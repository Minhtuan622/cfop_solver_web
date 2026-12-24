import { viewOptions } from "@/test/pickView";
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WcaCompetitions, { tabFromSearch } from "./WcaCompetitions";
import { toIsoDate } from "@/features/wca";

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

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
beforeEach(() => {
  // Giữ "hôm nay" trước các giải mẫu, kẻo giải mẫu bị coi là đã kết thúc khi ngày thật trôi qua.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-01T05:00:00Z"));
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
      "/wca/competitions/1",
    );
    expect(screen.queryByRole("link", { name: "Kết quả trực tiếp" })).toBeNull();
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

    expect(screen.getByText("Không tìm thấy giải nào khớp với từ khóa.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Xóa tìm kiếm" }));
    expect(screen.getByRole("link", { name: /Hungarian Open 2026/ })).toBeInTheDocument();
  });

  it("tells the visitor when the period holds no competition at all", () => {
    mocks.competitions.data = [];

    render(<WcaCompetitions />);

    expect(screen.getByText(/Chưa có giải WCA phù hợp/)).toBeInTheDocument();
  });

  it("pins competitions running today on top; the card itself opens the details", () => {
    const today = toIsoDate(new Date());
    mocks.competitions.data = [competition({ id: "Live2026", name: "Live Open", startDate: today, endDate: today })];

    render(<WcaCompetitions />);

    expect(screen.getByRole("heading", { name: "Đang diễn ra" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kết quả trực tiếp" })).toHaveAttribute("href", "/wca/live/Live2026");
    expect(screen.getByRole("link", { name: "Live Open" })).toHaveAttribute("href", "/wca/competitions/Live2026");
    expect(screen.queryByRole("heading", { name: "Các giải sắp diễn ra" })).toBeNull();
  });
});

describe("competitions that already ended", () => {
  it("drops a competition that ended yesterday from the upcoming list", () => {
    vi.setSystemTime(new Date("2026-12-14T03:00:00Z"));
    mocks.competitions.data = [
      competition({ id: "Done", name: "Master Cube Done 2026", startDate: "2026-12-12", endDate: "2026-12-13", longitude: 106.7 }),
      competition({ id: "Next", name: "Next Open 2026", startDate: "2026-12-20", endDate: "2026-12-20" }),
    ];

    render(<WcaCompetitions />);

    const upcoming = screen.getByRole("heading", { name: "Các giải sắp diễn ra" }).closest("section") as HTMLElement;
    expect(within(upcoming).queryByRole("link", { name: /Master Cube Done 2026/ })).toBeNull();
    expect(within(upcoming).getByRole("link", { name: /Next Open 2026/ })).toBeInTheDocument();
  });

  it("lists competitions that ended recently in their own section", () => {
    vi.setSystemTime(new Date("2026-12-14T03:00:00Z"));
    mocks.competitions.data = [
      competition({ id: "Done", name: "Master Cube Done 2026", startDate: "2026-12-12", endDate: "2026-12-13", longitude: 106.7 }),
      competition({ id: "Next", name: "Next Open 2026", startDate: "2026-12-20", endDate: "2026-12-20" }),
    ];

    render(<WcaCompetitions />);

    const past = screen.getByRole("heading", { name: "Giải đã diễn ra gần đây" }).closest("section") as HTMLElement;
    expect(within(past).getByRole("link", { name: /Master Cube Done 2026/ })).toHaveAttribute("href", "/wca/competitions/Done");
    expect(within(past).queryByRole("link", { name: /Next Open 2026/ })).toBeNull();
  });
});

describe("the WCA tabs", () => {
  it("has three tabs only", () => {
    render(<WcaCompetitions />);
    expect(viewOptions().map(tab => tab.textContent)).toEqual(["Lịch giải", "Bảng xếp hạng", "Luật & đội ngũ"]);
  });

  it("sends old tab links to the tab that now holds them", () => {
    expect(tabFromSearch("?tab=live")).toBe("calendar");
    expect(tabFromSearch("?tab=nearby")).toBe("calendar");
    expect(tabFromSearch("?tab=records")).toBe("rankings");
    expect(tabFromSearch("?tab=people")).toBe("rankings");
    expect(tabFromSearch("?tab=community")).toBe("community");
    expect(tabFromSearch("")).toBe("calendar");
  });
});
